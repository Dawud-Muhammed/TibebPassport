import "server-only";
import type { RegistrationStep } from "../domain/registration-events";
import { z } from "zod";
import { sampleCooperative } from "../../../seed/demo";
import { craftItemSchema, idSchema, makerSchema } from "../domain/schemas";
import { canonicalize, sha256Hex } from "../domain/canonical";
import { getServerEnv } from "../env";
import { registerPassport, readPassportOnChain } from "../solana/passport";
import { walletAddress } from "../solana/keys";
import { getStore } from "../store";
import { mediaSchema } from "../store/model";
import { ApiError } from "./api";
import { clientIp } from "./session";

export const registrationSchema = z.strictObject({
  requestId: z.uuid(),
  maker: z.union([
    z.strictObject({ id: idSchema }),
    makerSchema.pick({ firstName: true, region: true, practiceYears: true }),
  ]),
  ...craftItemSchema.pick({
    title: true,
    craft: true,
    materials: true,
    hoursToMake: true,
    priceEtb: true,
    story: true,
    consent: true,
  }).shape,
  photo: z.union([z.literal("sample"), mediaSchema]),
  vouch: z.literal(true),
});
export type Registration = z.infer<typeof registrationSchema>;

export async function submitRegistration(
  request: Request,
  data: Registration,
  onProgress?: (step: RegistrationStep) => void,
) {
  const store = getStore(),
    env = getServerEnv();
  const cooperative = sampleCooperative(walletAddress("coop"));
  const id = `craft-${data.requestId}`;
  const maker =
    "id" in data.maker
      ? await store.get("makers", data.maker.id)
      : { ...data.maker, id: `maker-${data.requestId}`, sampleData: true };
  if (!maker)
    throw new ApiError(
      400,
      "MAKER_UNKNOWN",
      "Select a saved maker or enter a new maker.",
    );
  const digest = sha256Hex(canonicalize(data));
  const lock = await store.get("registrations", id);
  if (!lock) {
    const allowed = await store.consumeMint(
      clientIp(request),
      env.MINT_LIMIT_PER_HOUR,
      env.MINT_LIMIT_PER_DAY,
      Date.now(),
      { reservation: id },
    );
    if (!allowed)
      throw new ApiError(
        429,
        "MINT_LIMIT",
        "The registration limit has been reached. Keep this draft and retry later.",
      );
    await store.create("registrations", id, { digest });
  }
  if ((lock ?? (await store.get("registrations", id)))?.digest !== digest) {
    throw new ApiError(
      409,
      "REGISTRATION_CONFLICT",
      "This registration has different saved details. Restore the original draft or start a new one.",
    );
  }
  await store.create("cooperatives", cooperative.id, cooperative);
  const issuer = await store.get("cooperatives", cooperative.id);
  if (
    !issuer ||
    issuer.status !== "verified" ||
    issuer.wallet !== cooperative.wallet
  )
    throw new ApiError(
      403,
      "ISSUER_UNVERIFIED",
      "This cooperative must be verified before it can register a craft.",
    );
  if (!("id" in data.maker)) {
    await store.create("makers", maker.id, maker);
    const saved = await store.get("makers", maker.id);
    if (!saved || canonicalize(saved) !== canonicalize(maker))
      throw new ApiError(
        409,
        "MAKER_CONFLICT",
        "This maker already has a different saved record.",
      );
  }
  let image = "/demo/scarf.svg";
  if (data.photo !== "sample") {
    const mediaId = sha256Hex(data.photo.data);
    await store.create("media", mediaId, data.photo);
    image = `/api/media/${mediaId}`;
  }
  const { title, craft, materials, hoursToMake, priceEtb, story, consent } =
    data;
  const item = {
    id,
    makerId: maker.id,
    cooperativeId: issuer.id,
    title,
    craft,
    materials,
    hoursToMake,
    priceEtb,
    story,
    consent,
    image,
    listed: false,
    sampleData: true,
  };
  const proof = await registerPassport({
    item,
    maker,
    cooperative: issuer,
    onProgress,
  });
  return { id, ...proof };
}

export async function setListing(id: string, listed: boolean) {
  const store = getStore(),
    item = await store.get("items", id);
  if (!item)
    throw new ApiError(404, "ITEM_UNKNOWN", "This craft could not be found.");
  const issuer = await store.get("cooperatives", item.cooperativeId);
  if (
    !issuer ||
    issuer.wallet !== walletAddress("coop") ||
    issuer.status !== "verified"
  )
    throw new ApiError(
      403,
      "ISSUER_UNVERIFIED",
      "This craft belongs to another issuer.",
    );
  if (!item.assetAddress)
    throw new ApiError(
      409,
      "DRAFT",
      "Record this craft on Devnet before listing it.",
    );
  if (listed) {
    const chain = await readPassportOnChain(item.assetAddress);
    if (
      !chain ||
      !item.collectionAddress ||
      chain.collectionAddress !== item.collectionAddress ||
      chain.owner !== issuer.wallet ||
      chain.updateAuthority !== issuer.wallet
    )
      throw new ApiError(
        409,
        "NOT_AVAILABLE",
        "This cooperative no longer holds the passport.",
      );
  }
  await store.put("items", id, { ...item, listed });
  return { id, listed };
}
