import bs58 from "bs58";
import { z } from "zod";

const webUrl = z.url({ protocol: /^https?$/ });

function text(limit: number) {
  // Replace controls before collapsing whitespace so pasted words keep their boundaries.
  return z
    .string()
    .transform((value) =>
      Array.from(value, (character) => {
        const code = character.codePointAt(0) ?? 0;
        return code < 32 || (code >= 127 && code <= 159) ? " " : character;
      })
        .join("")
        .replace(/\s+/gu, " ")
        .trim(),
    )
    .pipe(z.string().min(1).max(limit));
}

function bilingual(limit: number) {
  return z.strictObject({ en: text(limit), am: text(limit).optional() });
}
export const bilingualTextSchema = bilingual(1200);
export const nameSchema = bilingual(80);

function base58Bytes(bytes: number) {
  return z.string().refine(
    (value) => {
      if (
        value.length < bytes ||
        value.length > Math.ceil((bytes * Math.log(256)) / Math.log(58))
      )
        return false;
      try {
        return bs58.decode(value).length === bytes;
      } catch {
        return false;
      }
    },
    { message: `Expected a base58 value encoding ${bytes} bytes.` },
  );
}
export const addressSchema = base58Bytes(32);
export const signatureSchema = base58Bytes(64);
export const idSchema = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
export const timestampSchema = z.iso.datetime({ offset: true });
const hashSchema = z.string().regex(/^[a-f0-9]{64}$/);
export const consentSchema = z.strictObject({
  granted: z.literal(true),
  at: timestampSchema,
});

export const cooperativeSchema = z.strictObject({
  id: idSchema,
  name: nameSchema,
  region: nameSchema,
  wallet: addressSchema,
  status: z.enum(["verified", "pending"]),
  verifiedSince: z.union([timestampSchema, z.iso.date()]),
  verifiedBy: text(80),
  sampleData: z.boolean(),
  collectionAddress: addressSchema.optional(),
});

export const makerSchema = z.strictObject({
  id: idSchema,
  firstName: nameSchema,
  region: nameSchema,
  practiceYears: z.number().int().min(0).max(100),
  sampleData: z.boolean(),
});

const imageReference = z.union([
  z
    .string()
    .max(1024)
    .regex(/^\/(?:demo|api\/media)\/[\w.-]+$/),
  webUrl.max(2048),
]);
export const craftItemSchema = z.strictObject({
  id: idSchema,
  makerId: idSchema,
  cooperativeId: idSchema,
  title: nameSchema,
  craft: nameSchema,
  materials: bilingual(240),
  hoursToMake: z.number().positive().max(100_000),
  priceEtb: z.number().positive().max(100_000_000),
  image: imageReference,
  story: bilingualTextSchema,
  consent: consentSchema,
  sampleData: z.boolean(),
  listed: z.boolean(),
  assetAddress: addressSchema.optional(),
  collectionAddress: addressSchema.optional(),
  mintSignature: signatureSchema.optional(),
});

export const vouchSchema = z.strictObject({
  signer: addressSchema,
  signature: signatureSchema,
  message: z.string().min(1).max(512),
});

export const storyDocumentSchema = z.strictObject({
  name: text(80),
  symbol: z.literal("TIBEB"),
  description: text(1200),
  image: webUrl,
  external_url: webUrl,
  attributes: z
    .array(z.strictObject({ trait_type: text(80), value: text(240) }))
    .max(32),
  properties: z.strictObject({
    category: z.literal("image"),
    files: z
      .array(
        z.strictObject({
          uri: webUrl,
          type: z.enum([
            "image/webp",
            "image/svg+xml",
            "image/jpeg",
            "image/png",
          ]),
        }),
      )
      .min(1)
      .max(4),
  }),
  tibeb: z.strictObject({
    schemaVersion: z.literal(1),
    sampleData: z.boolean(),
    maker: makerSchema,
    cooperative: cooperativeSchema,
    craft: z.strictObject({
      id: idSchema,
      title: nameSchema,
      craft: nameSchema,
      materials: bilingual(240),
      hoursToMake: z.number().positive().max(100_000),
    }),
    consent: consentSchema,
    story: bilingualTextSchema,
    vouch: vouchSchema.optional(),
  }),
});

const safeLamports = z
  .number()
  .int()
  .nonnegative()
  .max(Number.MAX_SAFE_INTEGER);
export const saleReceiptSchema = z
  .strictObject({
    signature: signatureSchema,
    assetAddress: addressSchema,
    itemId: idSchema,
    buyer: addressSchema,
    cooperativeWallet: addressSchema,
    treasuryWallet: addressSchema,
    priceLamports: safeLamports.positive(),
    commissionLamports: safeLamports,
    priceEtb: z.number().positive().max(100_000_000),
    soldAt: timestampSchema,
  })
  .refine((sale) => sale.commissionLamports <= sale.priceLamports, {
    message: "The commission must fit within the sale price.",
  });

export const checkIds = [
  "asset_on_chain",
  "issuer_verified",
  "story_untampered",
  "vouch_signature",
] as const;
export const checkIdSchema = z.enum(checkIds);
export const checkStatusSchema = z.enum(["pass", "warn", "fail", "unknown"]);
export const verdictSchema = z.enum(["verified", "unverified", "unavailable"]);
export const checkResultSchema = z.strictObject({
  id: checkIdSchema,
  status: checkStatusSchema,
  explanation: bilingualTextSchema,
});
export const verificationReportSchema = z
  .strictObject({
    address: addressSchema,
    verdict: verdictSchema,
    owner: addressSchema.nullable(),
    checks: z.array(checkResultSchema).length(4),
    checkedAt: timestampSchema,
    proof: z.strictObject({
      collectionAddress: addressSchema.optional(),
      issuerWallet: addressSchema.optional(),
      storedHash: hashSchema.optional(),
      computedHash: hashSchema.optional(),
      vouchSignature: signatureSchema.optional(),
      metadataUri: webUrl.optional(),
      mintSignature: signatureSchema.optional(),
    }),
  })
  .superRefine((report, ctx) => {
    if (
      new Set(report.checks.map((check) => check.id)).size !== checkIds.length
    )
      ctx.addIssue({
        code: "custom",
        path: ["checks"],
        message: "Include one result for each of the four passport checks.",
      });
    if (
      (report.verdict === "verified") !==
      report.checks.every((check) => check.status === "pass")
    )
      ctx.addIssue({
        code: "custom",
        path: ["verdict"],
        message: "A verified verdict requires all four checks to pass.",
      });
  });
