import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  generateSigner,
  lamports,
  signerIdentity,
} from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import bs58 from "bs58";
import { afterEach, expect, it, vi } from "vitest";
import { sampleItem, sampleCooperative } from "../../../seed/demo";
import type * as StoreModule from "@/lib/store";
import { getStore, JsonFileStore } from "@/lib/store";
import { priceBreakdown } from "@/lib/domain/pricing";
import {
  confirmPurchase,
  matchesSignedSale,
  preparePurchase,
  prepareSchema,
} from "./checkout";
import { saleBuilder } from "./sale-transaction";
import { findReceipt } from "./receipt";
import { readPassportOnChain } from "./passport";
import { verifyPassport } from "./verify";
import { getUmi } from "./umi";
import type { VerificationReport } from "@/lib/domain/types";

vi.mock("./umi", () => ({ getUmi: vi.fn() }));
vi.mock("./passport", () => ({ readPassportOnChain: vi.fn() }));
vi.mock("./verify", () => ({
  verifyPassport: vi.fn(),
  invalidateVerification: vi.fn(),
}));
vi.mock("@/lib/store", async (original) => ({
  ...(await original<typeof StoreModule>()),
  getStore: vi.fn(),
}));
const disposable: string[] = [];
afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  await Promise.all(
    disposable
      .splice(0)
      .map((path) => rm(path, { recursive: true, force: true })),
  );
});

async function setup() {
  const temp = await mkdtemp(join(tmpdir(), "tibeb-sale-"));
  disposable.push(temp);
  const store = new JsonFileStore(temp);
  vi.mocked(getStore).mockReturnValue(store);
  const umi = createUmi("https://api.devnet.solana.com");
  const seller = generateSigner(umi);
  const buyer = generateSigner(umi);
  umi.use(signerIdentity(seller));
  vi.mocked(getUmi).mockResolvedValue(umi);
  const treasury = generateSigner(umi).publicKey;
  vi.stubEnv("TIBEB_TREASURY_PUBKEY", treasury);
  vi.stubEnv("DEMO_ETB_PER_SOL", "15000");
  vi.stubEnv("TIBEB_COMMISSION_BPS", "500");
  const item = {
    ...sampleItem,
    listed: true,
    assetAddress: generateSigner(umi).publicKey,
    collectionAddress: generateSigner(umi).publicKey,
  };
  const coop = sampleCooperative(seller.publicKey);
  await store.put("items", item.id, item);
  await store.put("cooperatives", coop.id, coop);
  const terms = {
    buyer: buyer.publicKey,
    cooperativeWallet: seller.publicKey,
    treasuryWallet: treasury,
    assetAddress: item.assetAddress,
    collectionAddress: item.collectionAddress,
    ...priceBreakdown(item.priceEtb, 15000, 500),
  };
  const builder = saleBuilder(umi, terms).setBlockhash(
    generateSigner(umi).publicKey,
  );
  const partial = await seller.signTransaction(builder.build(umi));
  const signed = await buyer.signTransaction(partial);
  const signature = bs58.encode(signed.signatures[0]!);
  const confirmed = {
    ...signed,
    response: { slot: 100n, blockTime: 1700000000n },
    meta: {
      err: null,
      fee: lamports(10000),
      logs: [],
      preBalances: [],
      postBalances: [],
      preTokenBalances: [],
      postTokenBalances: [],
      innerInstructions: null,
      loadedAddresses: { writable: [], readonly: [] },
      computeUnitsConsumed: null,
      costUnits: null,
    },
  };
  const lookup = vi
    .spyOn(umi.rpc, "getTransaction")
    .mockResolvedValue(confirmed);
  const chain = {
    address: item.assetAddress,
    owner: buyer.publicKey,
    updateAuthority: seller.publicKey,
    collectionAddress: item.collectionAddress,
    uri: "https://example.test/metadata/test",
    name: "Test",
    attributes: {},
  };
  vi.mocked(readPassportOnChain).mockResolvedValue(chain);
  return {
    store,
    item,
    umi,
    lookup,
    confirmed,
    chain,
    signed,
    terms,
    signature,
    input: { buyer: buyer.publicKey, itemId: item.id, signature },
    partial,
  };
}

it("matches both signatures and the complete atomic message, including exact split and treasury", async () => {
  const { umi, signed, partial, terms, signature } = await setup();
  expect(matchesSignedSale(umi, signed, terms, signature)).toBe(true);
  expect(matchesSignedSale(umi, partial, terms, signature)).toBe(false);
  for (const changed of [
    { ...terms, priceLamports: terms.priceLamports + 1 },
    { ...terms, cooperativeLamports: terms.cooperativeLamports - 1 },
    { ...terms, commissionLamports: terms.commissionLamports + 1 },
    { ...terms, treasuryWallet: generateSigner(umi).publicKey },
    { ...terms, assetAddress: generateSigner(umi).publicKey },
  ])
    expect(matchesSignedSale(umi, signed, changed, signature)).toBe(false);
});

it("persists one receipt under concurrent confirms, accepts the same retry, rejects replay for another listing or wallet", async () => {
  const { store, input, lookup, umi } = await setup();
  const [a, b] = await Promise.all([
    confirmPurchase(input),
    confirmPurchase(input),
  ]);
  expect(a).toEqual(b);
  expect(await store.list("receipts")).toHaveLength(1);
  const calls = lookup.mock.calls.length;
  expect(await confirmPurchase(input)).toEqual(a);
  expect(lookup).toHaveBeenCalledTimes(calls);
  await expect(
    confirmPurchase({ ...input, itemId: "another" }),
  ).rejects.toMatchObject({ code: "PAYMENT_MISMATCH" });
  await expect(
    confirmPurchase({ ...input, buyer: generateSigner(umi).publicKey }),
  ).rejects.toMatchObject({ code: "PAYMENT_MISMATCH" });
});

it("checks current ownership, confirmed execution, and the price before persisting", async () => {
  const { store, input, chain, lookup, confirmed } = await setup();
  vi.mocked(readPassportOnChain).mockResolvedValueOnce({
    ...chain,
    owner: chain.updateAuthority,
  });
  await expect(confirmPurchase(input)).rejects.toMatchObject({
    code: "OWNER_MISMATCH",
  });
  lookup.mockResolvedValueOnce({
    ...confirmed,
    meta: { ...confirmed.meta, err: "failed" },
  });
  await expect(confirmPurchase(input)).rejects.toMatchObject({
    code: "PAYMENT_MISMATCH",
  });
  vi.stubEnv("TIBEB_COMMISSION_BPS", "501");
  await expect(confirmPurchase(input)).rejects.toMatchObject({
    code: "PAYMENT_MISMATCH",
  });
  expect(await store.list("receipts")).toEqual([]);
});

it("relays a valid transaction and preserves a confirmed receipt with read-only storage", async () => {
  const { store, input, chain, lookup, signed, umi } = await setup();
  lookup.mockResolvedValueOnce(null);
  vi.mocked(readPassportOnChain).mockResolvedValueOnce({
    ...chain,
    owner: chain.updateAuthority,
  });
  const send = vi
    .spyOn(umi.rpc, "sendTransaction")
    .mockResolvedValue(signed.signatures[0]!);
  vi.spyOn(store, "create").mockRejectedValue(new Error("EROFS"));
  const result = await confirmPurchase({
    ...input,
    transaction: Buffer.from(umi.transactions.serialize(signed)).toString(
      "base64",
    ),
  });
  expect(result.stored).toBe(false);
  expect(result.receipt.signature).toBe(input.signature);
  expect(send).toHaveBeenCalledTimes(1);
});

it("requires a listed, verified item and rejects client-supplied prices before signing", async () => {
  const { store, item, input } = await setup();
  expect(
    prepareSchema.safeParse({ ...input, mode: "wallet", priceLamports: 1 })
      .success,
  ).toBe(false);
  const report: VerificationReport = {
    address: item.assetAddress,
    verdict: "unverified",
    owner: null,
    proof: {},
    checkedAt: new Date().toISOString(),
    checks: [],
  };
  vi.mocked(verifyPassport).mockResolvedValueOnce(report);
  await expect(
    preparePurchase({ itemId: item.id, mode: "demo" }),
  ).rejects.toMatchObject({ code: "UNVERIFIED" });
  await store.put("items", item.id, { ...item, listed: false });
  await expect(
    preparePurchase({ itemId: item.id, mode: "wallet", buyer: input.buyer }),
  ).rejects.toMatchObject({ code: "ITEM_NOT_LISTED" });
});

it("reports a competing confirmed owner when ownership changes during submission", async () => {
  const { input, chain, lookup, signed, umi } = await setup();
  lookup.mockResolvedValue(null);
  vi.mocked(readPassportOnChain)
    .mockResolvedValueOnce({ ...chain, owner: chain.updateAuthority })
    .mockResolvedValueOnce({ ...chain, owner: generateSigner(umi).publicKey });
  vi.spyOn(umi.rpc, "sendTransaction").mockRejectedValue(
    new Error("Transfer failed"),
  );
  await expect(
    confirmPurchase({
      ...input,
      transaction: Buffer.from(umi.transactions.serialize(signed)).toString(
        "base64",
      ),
    }),
  ).rejects.toMatchObject({ code: "ALREADY_SOLD" });
});

it("recovers a receipt by signature alone after a further transfer and a change of demo rate", async () => {
  const { store, input, chain, terms } = await setup();
  vi.mocked(readPassportOnChain).mockResolvedValue({
    ...chain,
    owner: chain.updateAuthority,
  });
  vi.stubEnv("DEMO_ETB_PER_SOL", "42");
  vi.stubEnv("TIBEB_COMMISSION_BPS", "10");
  expect(await findReceipt(input.signature)).toMatchObject({
    signature: input.signature,
    itemId: input.itemId,
    buyer: input.buyer,
    priceLamports: terms.priceLamports,
    commissionLamports: terms.commissionLamports,
    soldAt: "2023-11-14T22:13:20.000Z",
    priceEtb: null,
  });
  expect(await store.list("receipts")).toEqual([]);
});

it("does not issue a recovered receipt for a failed transaction or a different treasury", async () => {
  const { lookup, confirmed, input, umi } = await setup();
  lookup.mockResolvedValueOnce({
    ...confirmed,
    meta: { ...confirmed.meta, err: "failed" },
  });
  expect(await findReceipt(input.signature)).toBeNull();
  vi.stubEnv("TIBEB_TREASURY_PUBKEY", generateSigner(umi).publicKey);
  expect(await findReceipt(input.signature)).toBeNull();
});
