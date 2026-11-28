import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it, vi } from "vitest";
import type * as StoreModule from "@/lib/store";
import { getStore, JsonFileStore } from "@/lib/store";
import { sampleItem } from "../../../seed/demo";
import { ownedPassports } from "./holdings";
import { getUmi } from "./umi";
import { verifyPassport } from "./verify";
import type { VerificationReport } from "@/lib/domain/types";
import { generateSigner } from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import bs58 from "bs58";

const consent = vi.hoisted(() => vi.fn());
vi.mock("@/lib/marketplace/products", () => ({
  makerConsentWithdrawn: consent,
}));
vi.mock("./umi", () => ({ getUmi: vi.fn() }));
vi.mock("./verify", () => ({ verifyPassport: vi.fn() }));
vi.mock("@/lib/store", async (original) => ({
  ...(await original<typeof StoreModule>()),
  getStore: vi.fn(),
}));
const temp: string[] = [];
afterEach(async () => {
  await Promise.all(
    temp.splice(0).map((dir) => rm(dir, { force: true, recursive: true })),
  );
});

it("identifies historical receipts when owner queries fail and removes transferred passports", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tibeb-owner-"));
  temp.push(dir);
  const store = new JsonFileStore(dir);
  vi.mocked(getStore).mockReturnValue(store);
  const umi = createUmi("https://api.devnet.solana.com");
  const buyer = generateSigner(umi).publicKey;
  const assetAddress = generateSigner(umi).publicKey;
  const item = {
    ...sampleItem,
    assetAddress,
    id: "unit-90f18723-87b8-46bf-863e-b8d51df4b944-1",
  };
  const signature = bs58.encode(new Uint8Array(64));
  await store.put("items", item.id, item);
  await store.put("receipts", signature, {
    signature,
    assetAddress,
    itemId: item.id,
    buyer,
    cooperativeWallet: generateSigner(umi).publicKey,
    treasuryWallet: generateSigner(umi).publicKey,
    priceLamports: 100,
    commissionLamports: 5,
    priceEtb: 1,
    soldAt: new Date().toISOString(),
  });
  vi.mocked(getUmi).mockRejectedValue(new Error("offline"));
  const report: VerificationReport = {
    address: assetAddress,
    owner: null,
    verdict: "unavailable",
    checkedAt: new Date().toISOString(),
    checks: [],
    proof: {},
  };
  vi.mocked(verifyPassport).mockResolvedValueOnce(report);
  consent.mockResolvedValueOnce(true);
  expect(await ownedPassports(buyer)).toMatchObject({
    source: "receipts",
    passports: [
      {
        address: assetAddress,
        item: null,
        ownerConfirmed: false,
        verdict: "unavailable",
      },
    ],
  });
  vi.mocked(verifyPassport).mockResolvedValueOnce({
    ...report,
    owner: generateSigner(umi).publicKey,
    verdict: "verified",
  });
  expect((await ownedPassports(buyer)).passports).toEqual([]);
});

it("discovers the canonical scarf by its current owner without an owner index or a saved receipt", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tibeb-owner-"));
  temp.push(dir);
  const store = new JsonFileStore(dir);
  vi.mocked(getStore).mockReturnValue(store);
  const umi = createUmi("https://api.devnet.solana.com");
  const wallet = generateSigner(umi).publicKey;
  const address = generateSigner(umi).publicKey;
  await store.put("items", sampleItem.id, {
    ...sampleItem,
    assetAddress: address,
  });
  vi.mocked(getUmi).mockRejectedValue(new Error("Owner lookup unavailable"));
  const report: VerificationReport = {
    address,
    owner: wallet,
    verdict: "verified",
    proof: {},
    checks: [],
    checkedAt: new Date().toISOString(),
  };
  vi.mocked(verifyPassport).mockResolvedValueOnce(report);
  expect(await ownedPassports(wallet)).toMatchObject({
    source: "direct",
    passports: [{ address, ownerConfirmed: true, ownershipSource: "asset" }],
  });
  vi.mocked(verifyPassport).mockResolvedValueOnce({
    ...report,
    owner: null,
    verdict: "unavailable",
  });
  expect((await ownedPassports(wallet)).passports).toEqual([]);
  vi.mocked(verifyPassport).mockResolvedValueOnce(report);
  expect(
    (await ownedPassports(generateSigner(umi).publicKey)).passports,
  ).toEqual([]);
});
