import "server-only";
import {
  create,
  deserializeAssetV1,
  Key,
  MPL_CORE_PROGRAM_ID,
  updatePlugin,
} from "@metaplex-foundation/mpl-core";
import { createSignerFromKeypair } from "@metaplex-foundation/umi";
import bs58 from "bs58";
import { getCooperativeTrust } from "@/lib/identity/service";
import { ApiError } from "@/lib/security/api";
import { getUmi } from "./umi";
import { cooperativeKey } from "./marketplace-issuer";

type Trust = NonNullable<Awaited<ReturnType<typeof getCooperativeTrust>>>;
async function context(id: string) {
  const trust = await getCooperativeTrust(id);
  if (!trust)
    throw new ApiError(
      404,
      "COOP_NOT_FOUND",
      "This cooperative application was not found.",
    );
  const umi = await getUmi("coop"),
    signer = createSignerFromKeypair(umi, cooperativeKey(umi, id, "registry")),
    issuer = cooperativeKey(umi, id, "issuer").publicKey;
  return { umi, signer, issuer, trust };
}
function fields(trust: Trust, issuer: string) {
  return {
    schema: "tibeb:issuer:v1",
    cooperative_id: trust.id,
    issuer_wallet: issuer,
    status: trust.status,
    verification_level: trust.verifiedLevel ?? "",
    reviewed_at: trust.reviewedAt ?? "",
    recheck_by: trust.recheckBy ?? "",
  };
}
async function read(ctx: Awaited<ReturnType<typeof context>>) {
  const { umi, signer } = ctx;
  const raw = await umi.rpc.getAccount(signer.publicKey, {
    commitment: "confirmed",
  });
  if (!raw.exists) return null;
  if (raw.owner !== MPL_CORE_PROGRAM_ID || raw.data[0] !== Key.AssetV1)
    throw new Error("The public cooperative record has a different program.");
  const asset = deserializeAssetV1(raw);
  if (
    asset.owner !== umi.identity.publicKey ||
    asset.updateAuthority.type !== "Address" ||
    asset.updateAuthority.address !== umi.identity.publicKey ||
    !asset.attributes
  )
    throw new Error("The public cooperative record has a different authority.");
  if (
    asset.attributes.authority.type !== "UpdateAuthority" &&
    !(
      asset.attributes.authority.type === "Address" &&
      asset.attributes.authority.address === umi.identity.publicKey
    )
  )
    throw new Error("The public registry fields have a different authority.");
  return Object.fromEntries(
    asset.attributes.attributeList.map((a) => [a.key, a.value]),
  );
}
const agrees = (a: Record<string, string> | null, b: Record<string, string>) =>
  a !== null &&
  Object.entries(b).every(([k, v]) => a[k] === v) &&
  Object.keys(a).length === Object.keys(b).length;
export async function cooperativeRegistryStatus(id: string) {
  const ctx = await context(id),
    stored = await read(ctx);
  return {
    address: String(ctx.signer.publicKey),
    issuer: String(ctx.issuer),
    synced: agrees(stored, fields(ctx.trust, ctx.issuer)),
    status: stored?.status ?? null,
  };
}
// Every retry locates the same asset. A timeout is resolved by reading the
// confirmed account before returning an error or attempting a later update.
export async function syncCooperativeRegistry(id: string) {
  const ctx = await context(id),
    { umi, signer, trust, issuer } = ctx;
  if (
    !trust.reviewedAt &&
    trust.status !== "approved" &&
    trust.status !== "suspended"
  )
    throw new ApiError(
      409,
      "NOT_REVIEWED",
      "Approve this cooperative before publishing a registry record.",
    );
  const expected = fields(trust, issuer),
    old = await read(ctx);
  let signature: string | undefined;
  if (!agrees(old, expected)) {
    const plugin = {
      type: "Attributes" as const,
      attributeList: Object.entries(expected).map(([key, value]) => ({
        key,
        value,
      })),
    };
    const tx = old
      ? updatePlugin(umi, {
          asset: signer.publicKey,
          authority: umi.identity,
          plugin,
        })
      : create(umi, {
          asset: signer,
          owner: umi.identity.publicKey,
          updateAuthority: umi.identity.publicKey,
          name: "Tibeb cooperative record",
          uri: "",
          plugins: [plugin],
        });
    try {
      const confirmation = await tx.sendAndConfirm(umi, {
        confirm: { commitment: "confirmed" },
      });
      if (confirmation.result.value.err)
        throw new Error("The public registry change was not confirmed.");
      signature = bs58.encode(confirmation.signature);
    } catch (error) {
      if (!agrees(await read(ctx), expected)) throw error;
    }
  }
  const [after, current] = await Promise.all([
    read(ctx),
    getCooperativeTrust(id),
  ]);
  if (!current || !agrees(after, fields(current, issuer)))
    throw new ApiError(
      409,
      "REGISTRY_PENDING",
      "The cooperative changed. Sync its current decision again.",
    );
  return {
    address: String(signer.publicKey),
    status: current.status,
    signature,
  };
}
