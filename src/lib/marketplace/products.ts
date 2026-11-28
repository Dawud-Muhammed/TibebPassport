import "server-only";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { unavailableUnitIds } from "@/lib/commerce/inventory";
import {
  getApprovedCooperative,
  getCooperativeTrust,
} from "@/lib/identity/service";
import type { Account } from "@/lib/identity/model";
import { getStore, getStoreDriver } from "@/lib/store";
import {
  readPrivateState,
  updatePrivateState,
} from "@/lib/store/private-state";
import { ApiError } from "@/lib/security/api";
import {
  saveCraftPhoto,
  saveMakerPhoto,
  validateCraftPhoto,
} from "@/lib/security/registration-photo";
import { mediaSchema } from "@/lib/store/model";
import { cooperativeRegistryStatus } from "@/lib/solana/issuer-registry";
import { getMarketplaceIssuer } from "@/lib/solana/marketplace-issuer";
import { readPassportOnChain, registerPassport } from "@/lib/solana/passport";
import { getServerEnv } from "@/lib/env";
import {
  productState,
  initialProducts,
  detailsSchema,
  type Product,
} from "./product-model";

const readProducts = () =>
  readPrivateState("catalogue", productState, initialProducts);
const changeProducts = <T>(
  mutate: (state: ReturnType<typeof initialProducts>) => T,
) => updatePrivateState("catalogue", productState, initialProducts, mutate);
export const isReviewer = (user: Account) =>
  user.role === "admin" || user.role === "verifier";
export const isSeller = (user: Account) =>
  !!user.cooperativeId &&
  (user.role === "cooperative_owner" || user.role === "cooperative_staff");
function denied(): never {
  throw new ApiError(
    403,
    "FORBIDDEN",
    "Sign in with an approved cooperative or reviewer account.",
  );
}
function conflict(message: string): never {
  throw new ApiError(409, "PRODUCT_CONFLICT", message);
}
const pendingStatus = (p: Product) =>
  ["draft", "changes_requested"].includes(p.status);
function record(p: Product, user: Account, action: string, note = "") {
  p.version++;
  p.history.push({
    actor: user.id,
    action,
    note,
    at: new Date().toISOString(),
  });
}
export const submissionSchema = detailsSchema.extend({
  id: z.uuid(),
  version: z.int().nonnegative(),
  allowArchive: z.boolean().optional(),
  makerSource: z.string().max(80).optional(),
  photo: mediaSchema.optional(),
  makerPhoto: mediaSchema.optional(),
  evidence: mediaSchema.optional(),
  submit: z.boolean(),
});
export async function saveProduct(
  user: Account,
  data: z.output<typeof submissionSchema>,
) {
  if (!isSeller(user) || !user.cooperativeId) denied();
  const coop = await getApprovedCooperative(user.cooperativeId);
  if (!coop) denied();
  const existing = (await readProducts()).products[data.id];
  if (
    existing &&
    (existing.cooperativeId !== coop.id || !pendingStatus(existing))
  )
    denied();
  if (!existing && (!data.photo || !data.evidence))
    throw new ApiError(
      400,
      "PHOTOS_REQUIRED",
      "Add the craft photo and a separate photo of it being made.",
    );
  const store = getStore();
  const profile = data.makerSource
    ? Object.values((await readProducts()).products).find(
        (p) =>
          p.cooperativeId === coop.id &&
          p.makerId === data.makerSource &&
          p.status !== "removed",
      )
    : undefined;
  if (data.makerSource && !profile) denied();
  const [image, makerPhoto] = await Promise.all([
    data.photo ? saveCraftPhoto(store, data.photo) : existing?.image,
    data.makerPhoto
      ? saveMakerPhoto(store, data.makerPhoto)
      : (profile?.makerPhoto ?? existing?.makerPhoto),
  ]);
  if (!image) conflict("The craft photo is missing.");
  let evidenceId = existing?.evidenceId;
  if (data.evidence) {
    const evidence = data.evidence,
      id = randomUUID();
    await validateCraftPhoto(evidence);
    await store.create("reviewPhotos", id, evidence);
    evidenceId = id;
  }
  if (!evidenceId) conflict("Add a photo of the work in progress.");
  const details = detailsSchema.parse(
    Object.fromEntries(
      Object.keys(detailsSchema.shape).map((k) => [
        k,
        data[k as keyof typeof data],
      ]),
    ),
  );
  const now = new Date().toISOString(),
    proof = evidenceId;
  return changeProducts((state) => {
    const old = state.products[data.id];
    if (
      old &&
      (old.cooperativeId !== coop.id ||
        !pendingStatus(old) ||
        old.version !== data.version)
    )
      conflict("This draft changed. Open it again.");
    if (
      profile &&
      !Object.values(state.products).some(
        (row) =>
          row.makerId === profile.makerId &&
          row.cooperativeId === coop.id &&
          row.status !== "removed",
      )
    )
      conflict("This maker is no longer available.");
    if (!old && data.version !== 0) conflict("This draft no longer exists.");
    const p: Product = {
      ...details,
      id: data.id,
      makerId: profile?.makerId ?? old?.makerId ?? "maker-" + data.id,
      cooperativeId: coop.id,
      cooperativeName: coop.name,
      region: coop.region,
      image,
      ...(makerPhoto ? { makerPhoto } : {}),
      evidenceId: proof,
      consentAt: now,
      ...(data.allowArchive ? { archiveConsentAt: now } : {}),
      archives: [],
      status: data.submit ? "submitted" : "draft",
      version: old?.version ?? 0,
      units: [],
      history: old?.history ?? [],
      revisions: [],
      note: "",
      createdAt: old?.createdAt ?? now,
    };
    record(p, user, p.status);
    state.products[p.id] = p;
    return p.id;
  });
}
export async function managedProducts(user: Account) {
  if (!isReviewer(user) && !isSeller(user)) return [];
  return Object.values((await readProducts()).products)
    .filter((p) =>
      isReviewer(user)
        ? p.status !== "draft"
        : p.cooperativeId === user.cooperativeId,
    )
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
export async function reviewPhoto(user: Account, id: string) {
  const p = (await readProducts()).products[z.uuid().parse(id)];
  if (
    !p ||
    !(
      isReviewer(user) ||
      (isSeller(user) && user.cooperativeId === p.cooperativeId)
    )
  )
    return null;
  return getStore().get("reviewPhotos", p.evidenceId);
}
export const commandSchema = z.strictObject({
  id: z.uuid(),
  version: z.int().positive(),
  action: z.enum([
    "review",
    "changes",
    "approve",
    "list",
    "unlist",
    "remove",
    "replace",
    "withdraw",
  ]),
  note: z.string().trim().max(500).default(""),
  unitId: z.string().max(80).optional(),
});
export async function changeProduct(
  user: Account,
  command: z.output<typeof commandSchema>,
) {
  const { id, version, action, note, unitId } = command;
  const initial = (await readProducts()).products[id];
  if (!initial)
    throw new ApiError(404, "NOT_FOUND", "This craft could not be found.");
  const reviewer = isReviewer(user),
    seller = isSeller(user) && user.cooperativeId === initial.cooperativeId;
  if (!reviewer && !seller) denied();
  if (["review", "changes", "approve", "replace"].includes(action) && !reviewer)
    denied();
  if (["changes", "remove", "replace", "withdraw"].includes(action) && !note)
    conflict("Explain this decision so the cooperative can see why.");
  const coop = await getApprovedCooperative(initial.cooperativeId);
  if (!coop && !["remove", "withdraw"].includes(action)) denied();
  if (
    action === "replace" &&
    (!unitId || (await unavailableUnitIds()).has(unitId))
  )
    conflict("A reserved or sold passport cannot be replaced.");
  const work = await changeProducts((state) => {
    const p = state.products[id]!;
    if (p.version !== version)
      conflict("This craft changed. Open its latest details and try again.");
    switch (action) {
      case "review":
        if (p.status !== "submitted")
          conflict("Only a submitted craft can enter review.");
        p.status = "under_review";
        break;
      case "changes":
        if (p.status !== "under_review")
          conflict("Start the review before requesting changes.");
        p.status = "changes_requested";
        p.note = note;
        break;
      case "approve":
        if (!["under_review", "approving"].includes(p.status))
          conflict("Start the review before approving.");
        if (!p.issuer && coop)
          p.issuer = {
            name: coop.name.slice(0, 80),
            region: coop.region.slice(0, 80),
            verifiedSince: coop.reviewedAt ?? p.createdAt,
          };
        p.status = "approving";
        break;
      case "list":
        if (p.status !== "approved" || p.units.length !== p.stock)
          conflict("Approve every unit before listing this craft.");
        p.status = "listed";
        break;
      case "unlist":
        if (p.status !== "listed")
          conflict("This craft is already off the shop.");
        p.status = "approved";
        break;
      case "remove":
      case "withdraw":
        if (
          p.status === "removed" &&
          (action === "remove" ||
            p.history.some((e) => e.action === "withdraw"))
        )
          conflict("This craft was already removed.");
        p.status = "removed";
        p.note = note;
        break;
      case "replace": {
        if (p.status !== "approved")
          conflict("Take this craft off the shop before replacing a passport.");
        const index = p.units.findIndex((unit) => unit.id === unitId),
          old = p.units[index];
        if (!old) conflict("Select a current passport.");
        p.revisions.push({
          previousId: old.id,
          previousAddress: old.assetAddress,
          index: index + 1,
          reason: note,
          at: new Date().toISOString(),
          by: user.id,
        });
        p.status = "approving";
        break;
      }
    }
    if (action === "withdraw")
      for (const other of Object.values(state.products)) {
        if (
          other.id !== p.id &&
          other.makerId === p.makerId &&
          other.cooperativeId === p.cooperativeId
        ) {
          other.status = "removed";
          other.note = note;
          record(other, user, "withdraw", note);
        }
      }
    record(p, user, action, note);
    return p;
  });
  if (work.status === "approving") await issueUnits(work, user);
}
async function issueUnits(p: Product, user: Account) {
  if (!p.issuer || !(await getApprovedCooperative(p.cooperativeId))) denied();
  const store = getStore(),
    { umi } = await getMarketplaceIssuer(p.cooperativeId);
  const registry = await cooperativeRegistryStatus(p.cooperativeId);
  if (
    !registry.synced ||
    registry.status !== "approved" ||
    registry.issuer !== String(umi.identity.publicKey)
  )
    conflict(
      "Publish the cooperative’s current decision before creating passports.",
    );
  const issuer = {
    id: p.cooperativeId,
    name: { en: p.issuer.name },
    region: { en: p.issuer.region },
    wallet: String(umi.identity.publicKey),
    sampleData: false,
    status: "verified" as const,
    verifiedSince: p.issuer.verifiedSince,
    verifiedBy: "Tibeb",
  };
  await store.create("cooperatives", issuer.id, issuer);
  const saved = await store.get("cooperatives", issuer.id);
  if (!saved || saved.status !== "verified" || saved.wallet !== issuer.wallet)
    conflict("The cooperative signing account could not be confirmed.");
  const maker = {
    id: p.makerId,
    firstName: { en: p.makerFirstName },
    region: { en: p.makerRegion },
    practiceYears: p.practiceYears,
    sampleData: false,
  };
  const env = getServerEnv();
  for (let n = 1; n <= p.stock; n++) {
    const revision = p.revisions.filter((r) => r.index === n).length;
    const id = "unit-" + p.id + "-" + n + (revision ? "-r" + revision : "");
    if (p.units.some((unit) => unit.id === id)) continue;
    const fresh = (await readProducts()).products[p.id];
    if (
      fresh?.status !== "approving" ||
      !(await getApprovedCooperative(p.cooperativeId))
    )
      conflict("The approval was stopped.");
    if (
      !(await store.consumeMint(
        "reviewer-" + user.id,
        env.MINT_LIMIT_PER_HOUR,
        env.MINT_LIMIT_PER_DAY,
        Date.now(),
        { reservation: id },
      ))
    )
      throw new ApiError(
        429,
        "MINT_LIMIT",
        "The passport limit was reached. Resume approval later.",
      );
    const proof = await registerPassport({
      role: "marketplace",
      maker,
      cooperative: saved,
      item: {
        id,
        makerId: maker.id,
        cooperativeId: issuer.id,
        title: { en: p.title },
        craft: { en: p.category },
        materials: { en: p.materials },
        story: { en: p.makerStory },
        image: p.image,
        hoursToMake: p.hoursToMake,
        priceEtb: p.priceEtb,
        consent: { granted: true, at: p.consentAt },
        sampleData: false,
        listed: false,
      },
    });
    await changeProducts((state) => {
      const row = state.products[p.id]!;
      if (row.status !== "approving") conflict("The approval was stopped.");
      const unit = { id, assetAddress: proof.assetAddress };
      row.units[n - 1] = unit;
      const replacing = row.revisions.find(
        (r) => r.index === n && !r.replacement,
      );
      if (replacing) replacing.replacement = unit;
    });
  }
  await changeProducts((state) => {
    const row = state.products[p.id]!;
    if (row.status === "approving" && row.units.length === row.stock) {
      row.status = "approved";
      record(row, user, "approved");
    }
  });
}

export async function passportStanding(cooperativeId: string, address: string) {
  if (!z.uuid().safeParse(cooperativeId).success) return "legacy" as const;
  const [trust, state] = await Promise.all([
    getCooperativeTrust(cooperativeId),
    readProducts(),
  ]);
  const records = Object.values(state.products).filter(
    (p) => p.cooperativeId === cooperativeId,
  );
  if (
    records.some(
      (p) =>
        p.revisions.some((r) => r.previousAddress === address) ||
        (p.status === "removed" &&
          p.units.some((u) => u.assetAddress === address)),
    )
  )
    return "revoked" as const;
  if (!records.some((p) => p.units.some((u) => u.assetAddress === address)))
    return "inactive" as const;
  if (trust?.status === "suspended") return "suspended" as const;
  if (
    trust?.status !== "approved" ||
    !trust.recheckBy ||
    Date.parse(trust.recheckBy) <= Date.now()
  )
    return "inactive" as const;
  const registry = await cooperativeRegistryStatus(cooperativeId);
  return registry.synced && registry.status === "approved"
    ? ("active" as const)
    : ("inactive" as const);
}
async function listingFor(p: Product, taken?: Set<string>) {
  if (p.status !== "listed" || !(await getApprovedCooperative(p.cooperativeId)))
    return null;
  const issuer = await getStore().get("cooperatives", p.cooperativeId);
  if (!issuer || issuer.status !== "verified") return null;
  let units: Product["units"] = [],
    availabilityKnown = true;
  try {
    const registry = await cooperativeRegistryStatus(p.cooperativeId);
    if (
      !registry.synced ||
      registry.status !== "approved" ||
      registry.issuer !== issuer.wallet
    )
      throw new Error("Registry confirmation unavailable.");
    const eligible = p.units.filter((u) => !taken?.has(u.id));
    units = (
      await Promise.all(
        eligible.map(async (u) => {
          const chain = await readPassportOnChain(u.assetAddress);
          return chain?.owner === issuer.wallet &&
            chain.updateAuthority === issuer.wallet &&
            chain.attributes.cooperative_id === issuer.id
            ? u
            : null;
        }),
      )
    ).filter((u) => u !== null);
  } catch (error) {
    if (!taken) throw error;
    availabilityKnown = false;
  }
  return {
    id: p.id,
    cooperativeId: p.cooperativeId,
    cooperativeName: p.cooperativeName,
    image: p.image,
    title: p.title,
    category: p.category,
    priceEtb: p.priceEtb,
    weightGrams: p.weightGrams,
    availabilityKnown,
    units,
  };
}
export async function commerceListing(id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const p = (await readProducts()).products[id];
  return p ? listingFor(p) : null;
}
async function forShop(p: Product, taken: Set<string>) {
  const listing = await listingFor(p, taken);
  if (!listing) return null;
  const { units } = listing;
  return {
    id: p.id,
    title: p.title,
    cooperativeId: p.cooperativeId,
    cooperativeName: p.cooperativeName,
    region: p.region,
    makerId: p.makerId,
    makerFirstName: p.makerFirstName,
    makerRegion: p.makerRegion,
    makerStory: p.makerStory,
    makerPhoto: p.makerPhoto,
    skills: p.skills,
    practiceYears: p.practiceYears,
    category: p.category,
    image: p.image,
    materials: p.materials,
    priceEtb: p.priceEtb,
    weightGrams: p.weightGrams,
    size: p.size,
    care: p.care,
    units,
    status: !listing.availabilityKnown
      ? ("availability_unknown" as const)
      : units.length
        ? ("listed" as const)
        : ("sold_out" as const),
  };
}
export async function listCommerceProducts() {
  if (getStoreDriver() === "snapshot") return [];
  const rows = Object.values((await readProducts()).products).filter(
    (p) => p.status === "listed",
  );
  if (!rows.length) return [];
  const taken = await unavailableUnitIds();
  return (await Promise.all(rows.map((p) => forShop(p, taken)))).filter(
    (p) => p !== null,
  );
}
export async function getPublicProduct(id: string) {
  if (!z.uuid().safeParse(id).success || getStoreDriver() === "snapshot")
    return null;
  const p = (await readProducts()).products[id];
  return p ? forShop(p, await unavailableUnitIds()) : null;
}
export async function makerConsentWithdrawn(itemId: string) {
  const match = /^unit-([a-f0-9-]{36})-/.exec(itemId);
  if (!match?.[1]) return false;
  const row = (await readProducts()).products[match[1]];
  return row?.history.some((event) => event.action === "withdraw") ?? false;
}

const archiveInput = z.strictObject({
  productId: z.uuid(),
  unitId: z.string().max(80),
  txId: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
export { archiveInput };
export async function archivableStory(
  actor: Account,
  productId: string,
  unitId: string,
) {
  const p = (await readProducts()).products[z.uuid().parse(productId)];
  if (
    !p ||
    (!isReviewer(actor) &&
      !(isSeller(actor) && actor.cooperativeId === p.cooperativeId))
  )
    denied();
  if (
    !p.archiveConsentAt ||
    p.status === "removed" ||
    !(await getApprovedCooperative(p.cooperativeId))
  )
    conflict("Separate maker permission is required for permanent storage.");
  const unit = p.units.find((u) => u.id === unitId);
  if (!unit || p.revisions.some((r) => r.previousId === unit.id))
    conflict("Choose a current passport.");
  const doc = await getStore().get("stories", unit.id);
  if (
    !doc?.tibeb.vouch ||
    new URL(doc.external_url).pathname !== "/p/" + unit.assetAddress
  )
    conflict("This signed story is unavailable.");
  return { unit, bytes: Buffer.from(JSON.stringify(doc), "utf8") };
}
export async function attachArchive(
  actor: Account,
  input: z.output<typeof archiveInput>,
) {
  const { unit, bytes } = await archivableStory(
    actor,
    input.productId,
    input.unitId,
  );
  const { verifyArchive } = await import("./story-archive");
  await verifyArchive(input.txId, bytes);
  await changeProducts((state) => {
    const p = state.products[input.productId];
    if (
      !p?.archiveConsentAt ||
      p.status === "removed" ||
      !p.units.some((u) => u.id === unit.id) ||
      p.revisions.some((r) => r.previousId === unit.id)
    )
      conflict("This passport no longer accepts an archive.");
    const existing = p.archives.find((a) => a.unitId === unit.id);
    if (existing?.txId === input.txId) return;
    if (existing) conflict("This passport already has a verified archive.");
    p.archives.push({
      unitId: unit.id,
      txId: input.txId,
      at: new Date().toISOString(),
    });
    record(p, actor, "archive");
  });
}
export async function publicArchive(itemId: string, cooperativeId: string) {
  if (!itemId.startsWith("unit-")) return null;
  const row = Object.values((await readProducts()).products).find(
    (p) =>
      p.cooperativeId === cooperativeId &&
      p.status !== "removed" &&
      p.archiveConsentAt &&
      p.units.some((u) => u.id === itemId) &&
      !p.revisions.some((r) => r.previousId === itemId),
  );
  return row?.archives.find((a) => a.unitId === itemId)?.txId ?? null;
}

export async function visibleMakerPhoto(digest: string, actor: Account | null) {
  if (!/^[a-f0-9]{64}$/.test(digest)) return null;
  const path = "/api/maker-photos/" + digest;
  const candidates = Object.values((await readProducts()).products).filter(
    (p) => p.makerPhoto === path && p.status !== "removed",
  );
  let allowed = false;
  for (const p of candidates) {
    if (
      (actor &&
        (isReviewer(actor) ||
          (isSeller(actor) && actor.cooperativeId === p.cooperativeId))) ||
      (p.status === "listed" && (await getApprovedCooperative(p.cooperativeId)))
    ) {
      allowed = true;
      break;
    }
  }
  return allowed ? getStore().get("makerPortraits", digest) : null;
}
