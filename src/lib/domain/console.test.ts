import { publicKey } from "@metaplex-foundation/umi";
import { afterEach, expect, it, vi } from "vitest";
import { sampleCooperative, sampleItem } from "../../../seed/demo";
import { readPassportOnChain } from "../solana/passport";
import { JsonFileStore } from "../store";
import { consoleStatus } from "./console";

vi.mock("../solana/passport", () => ({ readPassportOnChain: vi.fn() }));
afterEach(() => vi.restoreAllMocks());
const wallet = "1".repeat(32);
const cooperative = sampleCooperative(wallet);
const item = { ...sampleItem, assetAddress: wallet, collectionAddress: wallet };
const chain = {
  address: wallet,
  owner: wallet,
  collectionAddress: wallet,
  updateAuthority: publicKey(wallet),
  uri: "",
  name: "",
  attributes: {},
};

it("uses current chain ownership to distinguish a draft, listed craft and recorded craft", async () => {
  vi.mocked(readPassportOnChain).mockResolvedValue(chain);
  expect(await consoleStatus(sampleItem, cooperative)).toBe("draft");
  expect(await consoleStatus(item, cooperative)).toBe("recorded");
  expect(await consoleStatus({ ...item, listed: true }, cooperative)).toBe(
    "listed",
  );
});
it("reports an unknown status when the chain cannot confirm the holder or issuing collection", async () => {
  vi.mocked(readPassportOnChain).mockRejectedValueOnce(new Error("offline"));
  expect(await consoleStatus({ ...item, listed: true }, cooperative)).toBe(
    "unknown",
  );
  vi.mocked(readPassportOnChain).mockResolvedValueOnce({
    ...chain,
    collectionAddress: null,
  });
  expect(await consoleStatus(item, cooperative)).toBe("unknown");
});
it("distinguishes a transfer from a confirmed sale to the current holder", async () => {
  const buyer = "9".repeat(42);
  vi.mocked(readPassportOnChain).mockResolvedValue({ ...chain, owner: buyer });
  const list = vi.spyOn(JsonFileStore.prototype, "list").mockResolvedValue([]);
  expect(await consoleStatus(item, cooperative)).toBe("transferred");
  list.mockResolvedValue([
    {
      signature: "1".repeat(64),
      assetAddress: wallet,
      itemId: item.id,
      buyer,
      cooperativeWallet: wallet,
      treasuryWallet: wallet,
      priceLamports: 10,
      commissionLamports: 1,
      priceEtb: 1,
      soldAt: new Date().toISOString(),
    },
  ]);
  expect(await consoleStatus(item, cooperative)).toBe("sold");
});
