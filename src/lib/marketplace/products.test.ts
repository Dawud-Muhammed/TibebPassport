import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import bs58 from "bs58";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Account } from "@/lib/identity/model";
import {
  getApprovedCooperative,
  getCooperativeTrust,
} from "@/lib/identity/service";
import { cooperativeRegistryStatus } from "@/lib/solana/issuer-registry";
import { getMarketplaceIssuer } from "@/lib/solana/marketplace-issuer";
import { registerPassport, readPassportOnChain } from "@/lib/solana/passport";
import { unavailableUnitIds } from "@/lib/commerce/inventory";
import { getStore } from "@/lib/store";
import {
  saveProduct,
  managedProducts,
  changeProduct,
  getPublicProduct,
  commerceListing,
  listCommerceProducts,
  passportStanding,
  reviewPhoto,
  visibleMakerPhoto,
  archivableStory,
  makerConsentWithdrawn,
  submissionSchema,
  type commandSchema,
} from "./products";
import type { z } from "zod";

vi.mock("@/lib/solana/issuer-registry", () => ({
  cooperativeRegistryStatus: vi.fn(),
}));
vi.mock("@/lib/identity/service", () => ({
  getApprovedCooperative: vi.fn(),
  getCooperativeTrust: vi.fn(),
}));
vi.mock("@/lib/solana/marketplace-issuer", () => ({
  getMarketplaceIssuer: vi.fn(),
}));
vi.mock("@/lib/solana/passport", () => ({
  registerPassport: vi.fn(),
  readPassportOnChain: vi.fn(),
}));
vi.mock("@/lib/commerce/inventory", () => ({ unavailableUnitIds: vi.fn() }));

const coopId = randomUUID();
const account = (role: Account["role"], cooperativeId?: string): Account => ({
  id: randomUUID(),
  displayName: "",
  language: "en",
  version: 1,
  addresses: [],
  role,
  cooperativeId,
});
const seller = account("cooperative_owner", coopId),
  reviewer = account("verifier");
const wallet = bs58.encode(Buffer.alloc(32, 3)),
  org = {
    id: coopId,
    name: "Test cooperative",
    region: "Addis",
    status: "approved" as const,
    verifiedLevel: "documents_checked" as const,
    reviewedAt: new Date().toISOString(),
    recheckBy: new Date(Date.now() + 31_536_000_000).toISOString(),
  };
let dir: string;
async function upload(color: string) {
  return {
    contentType: "image/webp" as const,
    data: (
      await sharp({
        create: { width: 48, height: 63, channels: 3, background: color },
      })
        .webp()
        .toBuffer()
    ).toString("base64"),
  };
}
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "tibeb-products-"));
  vi.stubEnv("TIBEB_DATA_DIR", dir);
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("MINT_LIMIT_PER_HOUR", "10");
  vi.mocked(cooperativeRegistryStatus).mockResolvedValue({
    address: wallet,
    issuer: wallet,
    synced: true,
    status: "approved",
  });
  vi.mocked(getApprovedCooperative).mockResolvedValue(org);
  vi.mocked(getCooperativeTrust).mockResolvedValue(org);
  const { createUmi } =
    await import("@metaplex-foundation/umi-bundle-defaults");
  const { createNoopSigner, publicKey, signerIdentity } =
    await import("@metaplex-foundation/umi");
  const umi = createUmi("https://api.devnet.solana.com").use(
    signerIdentity(createNoopSigner(publicKey(wallet))),
  );
  vi.mocked(getMarketplaceIssuer).mockResolvedValue({
    umi,
    secret: new Uint8Array(64),
  });
  let count = 0;
  vi.mocked(registerPassport).mockImplementation(async () => ({
    assetAddress: bs58.encode(Buffer.alloc(32, ++count)),
    assetExplorer: "",
    collectionExplorer: "",
    collectionAddress: wallet,
    mintSignature: undefined,
    collectionSignature: undefined,
    transactionExplorer: undefined,
  }));
  vi.mocked(readPassportOnChain).mockImplementation(async (address) => ({
    address,
    owner: wallet,
    updateAuthority: publicKey(wallet),
    collectionAddress: wallet,
    name: "",
    uri: "",
    attributes: { cooperative_id: coopId },
  }));
  vi.mocked(unavailableUnitIds).mockResolvedValue(new Set());
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  await rm(dir, { recursive: true, force: true });
});

it("requires independent review, resumes a partial batch, serves only available units, revokes replacements and withdraws the story", async () => {
  const id = randomUUID(),
    photo = await upload("red"),
    evidence = await upload("blue");
  const form = submissionSchema.parse({
    id,
    version: 0,
    makerFirstName: "Liya",
    makerRegion: "Addis",
    makerStory: "My bowl.",
    practiceYears: 6,
    skills: "Throwing",
    consent: true,
    title: "Blue bowl",
    category: "pottery",
    materials: "Clay",
    size: "8 cm",
    weightGrams: 200,
    priceEtb: 45.25,
    care: "Hand wash",
    hoursToMake: 2,
    stock: 2,
    photo,
    makerPhoto: photo,
    evidence,
    submit: true,
  });
  await expect(saveProduct(account("buyer"), form)).rejects.toThrow();
  await saveProduct(seller, form);
  const current = async () =>
    (await managedProducts(seller)).find((p) => p.id === id)!;
  const command = async (
    user: Account,
    action: z.output<typeof commandSchema>["action"],
    note = "",
    unitId?: string,
  ) =>
    changeProduct(user, {
      action,
      id,
      note,
      unitId,
      version: (await current()).version,
    });
  expect(await commerceListing(id)).toBeNull();
  expect(await reviewPhoto(account("buyer"), id)).toBeNull();
  expect((await reviewPhoto(reviewer, id))?.data).toBe(evidence.data);
  await expect(command(seller, "approve")).rejects.toThrow();
  await command(reviewer, "review");
  await command(reviewer, "changes", "Show the rim");
  let p = await current();
  await saveProduct(seller, {
    ...form,
    version: p.version,
    photo: undefined,
    evidence: undefined,
    submit: true,
  });
  expect((await current()).image).toEqual(p.image);
  const bytes = await getStore().get("media", p.image.split("/").at(-1)!);
  expect(bytes?.data).toBe(photo.data);
  await command(reviewer, "review");
  const success = vi.mocked(registerPassport).getMockImplementation()!;
  vi.mocked(registerPassport)
    .mockImplementationOnce(success)
    .mockRejectedValueOnce(new Error("RPC offline"));
  await expect(command(reviewer, "approve")).rejects.toThrow("RPC offline");
  p = await current();
  expect(p.status).toBe("approving");
  expect(p.units).toHaveLength(1);
  await command(reviewer, "approve");
  await command(seller, "list");
  p = await current();
  expect(p.units).toHaveLength(2);
  const [first, second] = p.units;
  expect(
    (await visibleMakerPhoto(p.makerPhoto!.split("/").at(-1)!, null))?.data,
  ).toBe(photo.data);
  await expect(archivableStory(reviewer, id, first!.id)).rejects.toThrow(
    /Separate maker permission/,
  );
  vi.mocked(unavailableUnitIds).mockResolvedValue(new Set([first!.id]));
  expect((await getPublicProduct(id))?.units).toEqual([second!]);
  vi.mocked(unavailableUnitIds).mockResolvedValue(
    new Set(p.units.map((u) => u.id)),
  );
  expect((await listCommerceProducts())[0]?.status).toBe("sold_out");
  expect((await commerceListing(id))?.units).toEqual(p.units);
  vi.mocked(unavailableUnitIds).mockResolvedValueOnce(new Set());
  vi.mocked(readPassportOnChain).mockRejectedValueOnce(
    new Error("RPC offline"),
  );
  expect((await listCommerceProducts())[0]?.status).toBe(
    "availability_unknown",
  );
  await command(seller, "unlist");
  await expect(
    command(reviewer, "replace", "Damaged tag", first!.id),
  ).rejects.toThrow(/reserved/);
  vi.mocked(unavailableUnitIds).mockResolvedValue(new Set());
  await command(reviewer, "replace", "Wrong tag", first!.id);
  expect(await passportStanding(coopId, first!.assetAddress)).toBe("revoked");
  p = await current();
  expect(p.units[0]?.assetAddress).not.toBe(first!.assetAddress);
  vi.mocked(getCooperativeTrust).mockResolvedValue({
    ...org,
    status: "suspended",
  });
  expect(await passportStanding(coopId, second!.assetAddress)).toBe(
    "suspended",
  );
  await command(seller, "withdraw", "The maker withdrew permission");
  expect(
    await visibleMakerPhoto(p.makerPhoto!.split("/").at(-1)!, null),
  ).toBeNull();
  expect(await makerConsentWithdrawn(second!.id)).toBe(true);
  expect(await passportStanding(coopId, second!.assetAddress)).toBe("revoked");
});
