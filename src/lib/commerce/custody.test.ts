import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { randomUUID, randomBytes } from "node:crypto";
import { publicKey } from "@metaplex-foundation/umi";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { claimPassport, transferPassports } from "./custody";
import { claimMessage } from "./claim-message";
import { orderSchema, type Order, type CommerceState } from "./model";

const fake = vi.hoisted(() => ({
  issuer: vi.fn(),
  chain: vi.fn(),
  transfer: vi.fn(),
  save: vi.fn(),
}));
vi.mock("@/lib/solana/marketplace-issuer", () => ({
  getMarketplaceIssuer: fake.issuer,
}));
vi.mock("@/lib/solana/passport", () => ({ readPassportOnChain: fake.chain }));
vi.mock("@metaplex-foundation/mpl-core", () => ({ transferV1: fake.transfer }));
vi.mock("./inventory", () => ({ changeCommerce: fake.save }));
let order: Order, owner: string;
const issuer = publicKey(bs58.encode(nacl.sign.keyPair().publicKey)),
  asset = publicKey(bs58.encode(nacl.sign.keyPair().publicKey));
beforeEach(() => {
  vi.stubEnv("PASSPORT_CUSTODY_SECRET", randomBytes(32).toString("hex"));
  owner = issuer;
  order = orderSchema.parse({
    id: randomUUID(),
    groupId: randomUUID(),
    requestId: randomUUID(),
    buyerId: "buyer1",
    coopId: "coop",
    ref: "tb-" + randomUUID().replaceAll("-", ""),
    lines: [
      {
        itemId: "item",
        title: "Basket",
        unitId: "one",
        assetAddress: asset,
        priceMinor: 100,
        weightGrams: 100,
      },
    ],
    delivery: {
      method: "pickup",
      recipient: "Test Buyer",
      email: "test@example.org",
      phone: "0912345678",
      address: "",
      notes: "",
      gift: "",
    },
    subtotal: 100,
    deliveryCost: 0,
    tax: 0,
    total: 100,
    commission: 5,
    subaccount: randomUUID(),
    payment: "paid",
    status: "delivered",
    created: Date.now(),
    code: "123456",
    timeline: [],
  });
  fake.issuer.mockResolvedValue({
    umi: {
      identity: { publicKey: issuer },
      payer: { publicKey: issuer },
      eddsa: {
        createKeypairFromSecretKey: (bytes: Uint8Array) => ({
          publicKey: publicKey(bs58.encode(bytes.slice(32))),
          secretKey: bytes,
        }),
      },
    },
  });
  fake.chain.mockImplementation(async () => ({
    collectionAddress: issuer,
    owner,
    updateAuthority: issuer,
    attributes: { cooperative_id: "coop" },
  }));
  fake.transfer.mockImplementation(
    (_u: unknown, params: { newOwner: string }) => ({
      sendAndConfirm: async () => {
        owner = params.newOwner;
        return { result: { value: { err: null } } };
      },
    }),
  );
  fake.save.mockImplementation(async (fn: (s: CommerceState) => unknown) =>
    fn({ orders: [order], ledger: [] }),
  );
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it("confirms the actual owner, recovers a write after a transfer and requires the destination's signature for a claim", async () => {
  fake.save.mockRejectedValueOnce(new Error("storage offline"));
  await expect(transferPassports(order)).rejects.toThrow("storage offline");
  expect(order.transfers.one).toBeUndefined();
  expect(owner).not.toBe(issuer);
  await transferPassports(order);
  expect(order.transfers.one).toBe(owner);
  expect(fake.transfer).toHaveBeenCalledTimes(1);
  const key = nacl.sign.keyPair(),
    address = bs58.encode(key.publicKey);
  const claim = {
    orderId: order.id,
    unitId: "one",
    address,
    signature: bs58.encode(
      nacl.sign.detached(
        new TextEncoder().encode(claimMessage(order.id, "one", address)),
        key.secretKey,
      ),
    ),
  };
  await expect(
    claimPassport({ id: "other", role: "buyer" }, claim),
  ).rejects.toThrow();
  await expect(
    claimPassport(
      { id: "buyer1", role: "buyer" },
      { ...claim, address: issuer },
    ),
  ).rejects.toThrow();
  await claimPassport({ id: "buyer1", role: "buyer" }, claim);
  expect(owner).toBe(address);
  expect(order.claims.one?.confirmed).toBe(true);
  await claimPassport({ id: "buyer1", role: "buyer" }, claim);
  expect(fake.transfer).toHaveBeenCalledTimes(2);
});
it("keeps the transfer pending if the fee payer's transaction fails, and never signs for an unexpected owner", async () => {
  fake.transfer.mockReturnValueOnce({
    sendAndConfirm: async () => ({ result: { value: { err: "failure" } } }),
  });
  await expect(transferPassports(order)).rejects.toThrow("not confirmed");
  expect(order.transfers.one).toBeUndefined();
  owner = asset;
  await expect(transferPassports(order)).rejects.toThrow("owner");
  expect(fake.transfer).toHaveBeenCalledTimes(1);
});
