import { z } from "zod";
import { addressSchema, idSchema } from "@/lib/domain/schemas";

export const categories = [
  "textile",
  "pottery",
  "leather",
  "jewelry",
  "basket",
  "wood",
] as const;
export const categoryLabels = {
  textile: ["Textiles", "ጨርቃ ጨርቅ"],
  pottery: ["Pottery", "ሸክላ"],
  leather: ["Leather", "ቆዳ"],
  jewelry: ["Jewelry", "ጌጣጌጥ"],
  basket: ["Baskets", "ቅርጫት"],
  wood: ["Woodwork", "እንጨት"],
} as const;
export const statusLabels = {
  draft: ["Draft", "ረቂቅ"],
  submitted: ["Submitted", "ቀርቧል"],
  under_review: ["Under review", "በግምገማ ላይ"],
  changes_requested: ["Changes requested", "ማስተካከያ ያስፈልጋል"],
  approving: ["Creating passports", "ፓስፖርቶች በመፍጠር ላይ"],
  approved: ["Approved", "ፀድቋል"],
  listed: ["Listed", "ለሽያጭ ቀርቧል"],
  sold_out: ["Sold out", "ተሽጧል"],
  removed: ["Removed", "ተነስቷል"],
} as const;
const label = (n: number) => z.string().trim().min(1).max(n);
const photoPath = z.string().regex(/^\/api\/media\/[a-f0-9]{64}$/);
export const detailsSchema = z.strictObject({
  title: label(80),
  category: z.enum(categories),
  materials: label(240),
  size: label(120),
  care: label(600),
  weightGrams: z.int().positive().max(100_000),
  priceEtb: z.number().positive().max(100_000_000).multipleOf(0.01),
  stock: z.int().min(1).max(25),
  hoursToMake: z.number().positive().max(100_000),
  makerFirstName: label(80),
  makerRegion: label(80),
  makerStory: label(1200),
  practiceYears: z.int().min(0).max(100),
  skills: label(200),
  consent: z.literal(true),
});
const unitSchema = z.strictObject({
  id: idSchema,
  assetAddress: addressSchema,
});
const revisionSchema = z.strictObject({
  previousId: idSchema,
  previousAddress: addressSchema,
  index: z.int().min(1).max(25),
  reason: label(500),
  at: z.iso.datetime(),
  by: z.uuid(),
  replacement: unitSchema.optional(),
});
export const productSchema = detailsSchema.extend({
  id: z.uuid(),
  makerId: idSchema,
  cooperativeId: z.uuid(),
  cooperativeName: label(120),
  region: label(100),
  image: photoPath,
  makerPhoto: z
    .string()
    .regex(/^\/api\/maker-photos\/[a-f0-9]{64}$/)
    .optional(),
  evidenceId: idSchema,
  consentAt: z.iso.datetime(),
  archiveConsentAt: z.iso.datetime().optional(),
  archives: z
    .array(
      z.object({
        unitId: idSchema,
        txId: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
        at: z.iso.datetime(),
      }),
    )
    .default([]),
  status: z.enum([
    "draft",
    "submitted",
    "under_review",
    "changes_requested",
    "approving",
    "approved",
    "listed",
    "sold_out",
    "removed",
  ]),
  units: z.array(unitSchema).max(25),
  version: z.int().nonnegative(),
  note: z.string().max(500),
  createdAt: z.iso.datetime(),
  issuer: z
    .object({
      name: label(80),
      region: label(80),
      verifiedSince: z.iso.datetime(),
    })
    .optional(),
  revisions: z.array(revisionSchema).default([]),
  history: z.array(
    z.strictObject({
      actor: z.uuid(),
      action: label(80),
      at: z.iso.datetime(),
      note: z.string().max(500),
    }),
  ),
});
export type Product = z.output<typeof productSchema>;
export type ProductDetails = z.output<typeof detailsSchema>;
export const productState = z.object({
  products: z.record(z.uuid(), productSchema),
});
export const initialProducts = (): z.infer<typeof productState> => ({
  products: {},
});
