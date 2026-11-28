import { z } from "zod";
import type { Maker } from "@/lib/domain/types";
import type { Registration } from "@/lib/security/registration";

const text = z.string().max(1200);
const media = z.strictObject({
  contentType: z.literal("image/webp"),
  data: z.base64().max(200000),
});
export const draftSchema = z.strictObject({
  requestId: z.uuid(),
  step: z.int().min(0).max(3),
  locked: z.boolean(),
  makerChoice: text,
  firstName: text,
  years: text,
  region: text,
  consentAt: z.iso.datetime().nullable(),
  title: text,
  category: text,
  materials: text,
  hours: text,
  price: text,
  photo: z.union([media, z.literal("sample")]).nullable(),
  english: text,
  amharic: text,
  vouch: z.boolean(),
});
export type Draft = z.infer<typeof draftSchema>;
export type DraftField = keyof Draft;
export const draftStorage = "tibeb-craft-draft-v1";

export function emptyDraft(): Draft {
  return {
    requestId: crypto.randomUUID(),
    step: 0,
    locked: false,
    makerChoice: "new",
    firstName: "",
    years: "",
    region: "",
    consentAt: null,
    title: "",
    category: "",
    materials: "",
    hours: "",
    price: "",
    photo: null,
    english: "",
    amharic: "",
    vouch: false,
  };
}

export function loadDraft() {
  try {
    const raw = localStorage.getItem(draftStorage);
    if (raw && raw.length <= 225000) {
      const result = draftSchema.safeParse(JSON.parse(raw) as unknown);
      if (result.success) return result.data;
    }
  } catch {
    /* Private browsing can disable local storage. */
  }
  return emptyDraft();
}

function numberInRange(value: string, min: number, max: number) {
  const n = Number(value);
  return value.trim() !== "" && Number.isFinite(n) && n >= min && n <= max;
}

export function invalidFields(d: Draft, step: number) {
  const fields: DraftField[] = [];
  if (step === 0) {
    if (d.makerChoice === "new") {
      if (!d.firstName.trim() || d.firstName.trim().length > 80)
        fields.push("firstName");
      if (!numberInRange(d.years, 0, 100) || !Number.isInteger(Number(d.years)))
        fields.push("years");
      if (!d.region.trim() || d.region.trim().length > 80)
        fields.push("region");
    }
    if (!d.consentAt) fields.push("consentAt");
  }
  if (step === 1) {
    if (!d.title.trim() || d.title.trim().length > 80) fields.push("title");
    if (!d.category.trim() || d.category.trim().length > 80)
      fields.push("category");
    if (!d.materials.trim() || d.materials.trim().length > 240)
      fields.push("materials");
    if (!numberInRange(d.hours, 0.01, 100_000)) fields.push("hours");
    if (!numberInRange(d.price, 0.01, 100_000_000)) fields.push("price");
    if (!d.photo) fields.push("photo");
  }
  if (step === 2 && (!d.english.trim() || d.english.length > 1200))
    fields.push("english");
  if (step === 2 && d.amharic.length > 1200) fields.push("amharic");
  if (step === 3 && !d.vouch) fields.push("vouch");
  return fields;
}

export function registrationPayload(
  draft: Draft,
  makers: Maker[],
  fallback: Maker,
): Registration {
  if (
    !draft.consentAt ||
    !draft.photo ||
    [0, 1, 2, 3].some((step) => invalidFields(draft, step).length)
  )
    throw new Error("INVALID_DRAFT");
  const existing = makers.find((maker) => maker.id === draft.makerChoice);
  const fresh =
    draft.makerChoice === "sample"
      ? fallback
      : {
          firstName: { en: draft.firstName.trim() },
          region: { en: draft.region.trim() },
          practiceYears: Number(draft.years),
        };
  if (
    !existing &&
    draft.makerChoice !== "new" &&
    draft.makerChoice !== "sample"
  )
    throw new Error("MAKER_UNKNOWN");
  return {
    requestId: draft.requestId,
    maker: existing
      ? { id: existing.id }
      : {
          firstName: fresh.firstName,
          region: fresh.region,
          practiceYears: fresh.practiceYears,
        },
    title: { en: draft.title.trim() },
    craft: { en: draft.category.trim() },
    materials: { en: draft.materials.trim() },
    hoursToMake: Number(draft.hours),
    priceEtb: Number(draft.price),
    story: {
      en: draft.english.trim(),
      ...(draft.amharic.trim() ? { am: draft.amharic.trim() } : {}),
    },
    photo: draft.photo,
    consent: { granted: true, at: draft.consentAt },
    vouch: true,
  };
}
