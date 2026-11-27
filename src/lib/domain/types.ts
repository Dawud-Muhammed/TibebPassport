import type { z } from "zod";
import type * as schemas from "./schemas";

export type BilingualText = z.infer<typeof schemas.bilingualTextSchema>;
export type Cooperative = z.infer<typeof schemas.cooperativeSchema>;
export type Maker = z.infer<typeof schemas.makerSchema>;
export type CraftItem = z.infer<typeof schemas.craftItemSchema>;
export type StoryDocument = z.infer<typeof schemas.storyDocumentSchema>;
export type SaleReceipt = z.infer<typeof schemas.saleReceiptSchema>;
export type CheckId = z.infer<typeof schemas.checkIdSchema>;
export type CheckStatus = z.infer<typeof schemas.checkStatusSchema>;
export type CheckResult = z.infer<typeof schemas.checkResultSchema>;
export type VerificationReport = z.infer<
  typeof schemas.verificationReportSchema
>;
export type Verdict = z.infer<typeof schemas.verdictSchema>;
export type Vouch = z.infer<typeof schemas.vouchSchema>;
