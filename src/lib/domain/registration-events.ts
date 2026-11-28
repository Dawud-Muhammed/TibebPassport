import { z } from "zod";
import { addressSchema, idSchema, signatureSchema } from "./schemas";

export const registrationStep = z.enum(["signing", "recording", "confirming"]);
export type RegistrationStep = z.infer<typeof registrationStep>;
export const registrationResult = z.object({
  id: idSchema,
  assetAddress: addressSchema,
  collectionAddress: addressSchema,
  mintSignature: signatureSchema.optional(),
});
export const registrationFailure = z.object({
  code: z.string().max(80),
  message: z.string().max(500),
});
export const registrationEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("progress"), step: registrationStep }),
  z.object({ type: z.literal("recorded"), record: registrationResult }),
  z.object({ type: z.literal("error"), error: registrationFailure }),
]);
