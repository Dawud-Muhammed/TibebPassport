import { randomUUID } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import {
  keypairIdentity,
  lamports,
  type PublicKey,
} from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { MPL_CORE_PROGRAM_ID, Key } from "@metaplex-foundation/mpl-core";
import bs58 from "bs58";
import type * as Core from "@metaplex-foundation/mpl-core";
import { getUmi } from "./umi";
import { getCooperativeTrust } from "@/lib/identity/service";
import {
  syncCooperativeRegistry,
  cooperativeRegistryStatus,
} from "./issuer-registry";
const fake = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  decoded: vi.fn(),
}));
vi.mock("@metaplex-foundation/mpl-core", async (prior) => ({
  ...(await prior<typeof Core>()),
  create: fake.create,
  updatePlugin: fake.update,
  deserializeAssetV1: fake.decoded,
}));
vi.mock("./umi", () => ({ getUmi: vi.fn() }));
vi.mock("@/lib/identity/service", () => ({ getCooperativeTrust: vi.fn() }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
it("creates one platform-controlled record, reads back its decision, reconciles a suspended issuer and recovers interrupted replies", async () => {
  const umi = createUmi("https://api.devnet.solana.com"),
    pair = umi.eddsa.generateKeypair(),
    id = randomUUID();
  umi.use(keypairIdentity(pair));
  vi.stubEnv("COOP_SECRET_KEY", bs58.encode(pair.secretKey));
  vi.mocked(getUmi).mockResolvedValue(umi);
  const org = {
    id,
    name: "Sample",
    region: "Addis",
    status: "approved" as const,
    verifiedLevel: "documents_checked" as const,
    reviewedAt: new Date().toISOString(),
    recheckBy: new Date(Date.now() + 60000).toISOString(),
  };
  vi.mocked(getCooperativeTrust).mockResolvedValue(org);
  type Attribute = { key: string; value: string };
  let attributes: Attribute[] | undefined;
  vi.spyOn(umi.rpc, "getAccount").mockImplementation(
    async (publicKey: PublicKey) =>
      attributes
        ? {
            exists: true,
            publicKey,
            owner: MPL_CORE_PROGRAM_ID,
            data: Uint8Array.of(Key.AssetV1),
            lamports: lamports(1),
            executable: false,
          }
        : { exists: false, publicKey },
  );
  fake.decoded.mockImplementation(() => ({
    owner: pair.publicKey,
    updateAuthority: { type: "Address", address: pair.publicKey },
    attributes: {
      attributeList: attributes,
      authority: { type: "UpdateAuthority" },
    },
  }));
  fake.create.mockImplementation(
    (_ctx, args: { plugins: [{ attributeList: Attribute[] }] }) => ({
      sendAndConfirm: async () => {
        attributes = args.plugins[0].attributeList;
        throw new Error("network interrupted after confirmation");
      },
    }),
  );
  fake.update.mockImplementation(
    (_ctx, args: { plugin: { attributeList: Attribute[] } }) => ({
      sendAndConfirm: async () => {
        attributes = args.plugin.attributeList;
        return {
          signature: new Uint8Array(64),
          result: { value: { err: null } },
        };
      },
    }),
  );
  expect((await cooperativeRegistryStatus(id)).synced).toBe(false);
  const first = await syncCooperativeRegistry(id);
  await syncCooperativeRegistry(id);
  expect(fake.create).toHaveBeenCalledTimes(1);
  expect(await cooperativeRegistryStatus(id)).toMatchObject({
    synced: true,
    status: "approved",
    address: first.address,
  });
  vi.mocked(getCooperativeTrust).mockResolvedValue({
    ...org,
    status: "suspended",
  });
  expect((await cooperativeRegistryStatus(id)).synced).toBe(false);
  const second = await syncCooperativeRegistry(id);
  await syncCooperativeRegistry(id);
  expect(second.address).toBe(first.address);
  expect(fake.update).toHaveBeenCalledTimes(1);
  expect((await cooperativeRegistryStatus(id)).status).toBe("suspended");
  fake.decoded.mockReturnValueOnce({
    owner: umi.eddsa.generateKeypair().publicKey,
  });
  await expect(cooperativeRegistryStatus(id)).rejects.toThrow(/authority/);
});
