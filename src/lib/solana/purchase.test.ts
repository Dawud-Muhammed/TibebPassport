import { generateSigner, signerIdentity } from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { getTransferSolInstructionDataSerializer } from "@metaplex-foundation/mpl-toolbox";
import nacl from "tweetnacl";
import bs58 from "bs58";
import { afterEach, expect, it, vi } from "vitest";
import { sampleItem } from "../../../seed/demo";
import { getUmi } from "./umi";
import { readPassportOnChain } from "./passport";
import { buildPurchaseTx, purchaseAsDemoBuyer, saleMemo } from "./purchase";

vi.mock("./umi", () => ({ getUmi: vi.fn() }));
vi.mock("./passport", () => ({ readPassportOnChain: vi.fn() }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function setup() {
  const umi = createUmi("https://api.devnet.solana.com");
  const coop = generateSigner(umi);
  const buyer = generateSigner(umi);
  umi.use(signerIdentity(coop));
  const buyerUmi = createUmi("https://api.devnet.solana.com").use(
    signerIdentity(buyer),
  );
  vi.mocked(getUmi).mockImplementation(async (role) =>
    role === "buyer" ? buyerUmi : umi,
  );
  const treasury = generateSigner(umi).publicKey;
  vi.stubEnv("TIBEB_TREASURY_PUBKEY", treasury);
  vi.stubEnv("TIBEB_COMMISSION_BPS", "500");
  vi.stubEnv("DEMO_ETB_PER_SOL", "15000");
  const asset = generateSigner(umi).publicKey;
  const collection = generateSigner(umi).publicKey;
  const chain = {
    address: asset,
    owner: coop.publicKey,
    collectionAddress: collection,
    updateAuthority: coop.publicKey,
    uri: "https://example.test/api/metadata/sample",
    name: "Sample",
    attributes: {},
  };
  vi.mocked(readPassportOnChain).mockResolvedValue(chain);
  vi.spyOn(umi.rpc, "getLatestBlockhash").mockResolvedValue({
    blockhash: generateSigner(umi).publicKey,
    lastValidBlockHeight: 100,
  });
  const item = {
    ...sampleItem,
    assetAddress: asset,
    collectionAddress: collection,
    listed: true,
  };
  return {
    umi,
    buyerUmi,
    coop,
    buyer,
    treasury,
    chain,
    item,
    asset,
    collection,
  };
}

it("builds a single browser-signable sale with buyer fee payer and cooperative co-signature", async () => {
  const { umi, item, buyer, coop, asset, treasury, collection } = setup();
  const prepared = await buildPurchaseTx(item, buyer.publicKey);
  const wire = Buffer.from(prepared.transaction, "base64");
  expect(wire.byteLength).toBeLessThanOrEqual(1232);
  const tx = umi.transactions.deserialize(wire);
  const { message } = tx;
  expect(message.version).toBe("legacy");
  expect(message.accounts.slice(0, 2)).toEqual([
    buyer.publicKey,
    coop.publicKey,
  ]);
  expect(message.header.numRequiredSignatures).toBe(2);
  expect(nacl.verify(tx.signatures[0]!, new Uint8Array(64))).toBe(true);
  expect(
    nacl.sign.detached.verify(
      tx.serializedMessage,
      tx.signatures[1]!,
      bs58.decode(coop.publicKey),
    ),
  ).toBe(true);
  const programs = message.instructions.map(
    (i) => message.accounts[i.programIndex],
  );
  expect(programs).toEqual([
    "11111111111111111111111111111111",
    "11111111111111111111111111111111",
    "CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d",
    "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
  ]);
  const [payout, commission, transfer, memo] = message.instructions;
  const accounts = (indexes: number[]) =>
    indexes.map((i) => message.accounts[i]);
  expect(accounts(payout!.accountIndexes)).toEqual([
    buyer.publicKey,
    coop.publicKey,
  ]);
  expect(accounts(commission!.accountIndexes)).toEqual([
    buyer.publicKey,
    treasury,
  ]);
  expect(
    getTransferSolInstructionDataSerializer().deserialize(payout!.data)[0]
      .amount.basisPoints,
  ).toBe(BigInt(prepared.cooperativeLamports));
  expect(
    getTransferSolInstructionDataSerializer().deserialize(commission!.data)[0]
      .amount.basisPoints,
  ).toBe(BigInt(prepared.commissionLamports));
  expect(accounts(transfer!.accountIndexes).slice(0, 5)).toEqual([
    asset,
    collection,
    buyer.publicKey,
    coop.publicKey,
    buyer.publicKey,
  ]);
  expect(new TextDecoder().decode(memo!.data)).toBe(
    saleMemo(asset, prepared.priceLamports, prepared.commissionLamports),
  );
});

it("has the demo buyer sign and send the same atomic payment, and checks execution errors", async () => {
  const { buyerUmi, buyer, item } = setup();
  const send = vi
    .spyOn(buyerUmi.rpc, "sendTransaction")
    .mockImplementation(async (tx) => {
      expect(
        nacl.sign.detached.verify(
          tx.serializedMessage,
          tx.signatures[0]!,
          bs58.decode(buyer.publicKey),
        ),
      ).toBe(true);
      return tx.signatures[0]!;
    });
  const confirmed = vi
    .spyOn(buyerUmi.rpc, "confirmTransaction")
    .mockResolvedValue({ context: { slot: 10 }, value: { err: null } });
  const result = await purchaseAsDemoBuyer(item);
  expect(result.signature).toMatch(/^[1-9A-HJ-NP-Za-km-z]{64,88}$/);
  expect(send).toHaveBeenCalledTimes(1);
  confirmed.mockResolvedValueOnce({
    context: { slot: 11 },
    value: { err: "failure" },
  });
  await expect(purchaseAsDemoBuyer(item)).rejects.toThrow("PURCHASE_FAILED");
});

it("refuses a second sale, an unlisted item and an unrelated collection", async () => {
  const { chain, item, buyer, umi } = setup();
  vi.mocked(readPassportOnChain).mockResolvedValueOnce({
    ...chain,
    owner: buyer.publicKey,
  });
  await expect(buildPurchaseTx(item, buyer.publicKey)).rejects.toThrow(
    "ALREADY_SOLD",
  );
  await expect(
    buildPurchaseTx({ ...item, listed: false }, buyer.publicKey),
  ).rejects.toThrow("ITEM_NOT_LISTED");
  await expect(
    buildPurchaseTx(
      { ...item, collectionAddress: buyer.publicKey },
      buyer.publicKey,
    ),
  ).rejects.toThrow("PASSPORT_ISSUER_MISMATCH");
  expect(umi.rpc.getLatestBlockhash).not.toHaveBeenCalled();
});
