import { z } from "zod";
import {
  addressSchema,
  idSchema,
  signatureSchema,
  saleReceiptSchema,
} from "@/lib/domain/schemas";
import { translator, type Locale } from "@/lib/i18n";

const transaction = z.base64().min(4).max(1644);
export const pendingSchema = z.object({
  itemId: idSchema,
  buyer: addressSchema,
  signature: signatureSchema,
  transaction: transaction.optional(),
});
export type PendingPurchase = z.infer<typeof pendingSchema>;
export const preparedSchema = z.object({
  mode: z.enum(["demo", "wallet"]),
  buyer: addressSchema,
  transaction,
  signature: signatureSchema.optional(),
  priceLamports: z.number().int().positive(),
  commissionLamports: z.number().int().nonnegative(),
  priceEtb: z.number().positive(),
});
export const confirmedSchema = z.object({
  receipt: saleReceiptSchema,
  stored: z.boolean(),
});
export type ConfirmedPurchase = z.infer<typeof confirmedSchema>["receipt"];
const errorSchema = z.object({ error: z.object({ code: z.string() }) });

export async function purchasePost<T>(
  endpoint: "prepare" | "confirm",
  payload: unknown,
  schema: z.ZodType<T>,
  onResponse?: () => void,
) {
  const response = await fetch("/api/purchase/" + endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(45000),
  });
  onResponse?.();
  const body: unknown = await response.json();
  if (!response.ok) {
    const parsed = errorSchema.safeParse(body);
    throw new Error(
      parsed.success ? parsed.data.error.code : "SERVICE_UNAVAILABLE",
    );
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new Error("SERVICE_UNAVAILABLE");
  return parsed.data;
}

export function errorCode(reason: unknown) {
  const message = reason instanceof Error ? reason.message : "";
  if (
    (typeof reason === "object" &&
      reason !== null &&
      "code" in reason &&
      reason.code === 4001) ||
    /reject|denied|declined|cancel/i.test(message)
  )
    return "REJECTED";
  if (
    /wrong.network|unsupported.(network|chain)|switch.*(network|chain)|chain.*unsupported/i.test(
      message,
    )
  )
    return "WRONG_NETWORK";
  return /^[A-Z_]+$/.test(message) ? message : "SERVICE_UNAVAILABLE";
}

export function purchaseMessage(code: string, locale: Locale) {
  const { t } = translator(locale);
  switch (code) {
    case "REJECTED":
      return t(
        "You declined the wallet request. Confirm again when you’re ready.",
        "የቦርሳውን ጥያቄ አልተቀበሉም። ሲዘጋጁ እንደገና ያረጋግጡ።",
      );
    case "INSUFFICIENT_FUNDS":
      return t(
        "Your wallet needs more test money to cover the price and the payment fee. Add free test money, then try again.",
        "ለዋጋውና ለአውታረ መረቡ ክፍያ በገዢው ቦርሳ በቂ የሙከራ SOL የለም። የሙከራ SOL ጨምረው ይድገሙ።",
      );
    case "ITEM_NOT_FOUND":
    case "NOT_AVAILABLE":
    case "ITEM_NOT_LISTED":
    case "ALREADY_SOLD":
      return t(
        "This scarf is no longer available. Return to the shop to see current listings.",
        "ይህ ሻርፕ ከእንግዲህ ለሽያጭ አይገኝም። የሚገኙትን ዕቃዎች በገበያው ይመልከቱ።",
      );
    case "WRONG_NETWORK":
      return t(
        "In your wallet settings, choose Solana Devnet, the practice network. Then try again.",
        "በቦርሳዎ ቅንብር ውስጥ የሙከራ አውታረ መረቡን Solana Devnet ይምረጡ። ከዚያ ደግመው ይሞክሩ።",
      );
    case "WALLET_CHANGED":
    case "INVALID_BUYER":
      return t(
        "Choose your buyer wallet again before continuing.",
        "ከመቀጠልዎ በፊት የገዢውን ቦርሳ እንደገና ይምረጡ።",
      );
    case "UNSUPPORTED_WALLET":
    case "WALLET_UNAVAILABLE":
      return t(
        "This wallet is unavailable for checkout. Choose another wallet.",
        "በዚህ ቦርሳ ግዢ አይቻልም። ሌላ ቦርሳ ይምረጡ።",
      );
    case "CONFIRMATION_PENDING":
      return t(
        "Solana is still confirming this purchase. Check the same payment again.",
        "Solana ግዢውን ገና እያረጋገጠ ነው። የዚሁን ክፍያ ሁኔታ እንደገና ያረጋግጡ።",
      );
    case "EXPIRED":
      return t(
        "The wallet request expired. Confirm again for a fresh request.",
        "የቦርሳው ጥያቄ ጊዜ አልፎበታል። ለአዲስ ጥያቄ እንደገና ያረጋግጡ።",
      );
    case "PRICE_CHANGED":
      return t(
        "The price changed. Reload the item to review its current price.",
        "ዋጋው ተቀይሯል። አዲሱን ዋጋ ለማየት ገጹን ዳግም ይክፈቱ።",
      );
    case "UNVERIFIED":
    case "PAYMENT_MISMATCH":
    case "OWNER_MISMATCH":
    case "SIGNATURE_MISSING":
      return t(
        "The purchase details could not be verified. Check the item’s passport before continuing.",
        "የግዢው ዝርዝር አልተረጋገጠም። ከመቀጠልዎ በፊት ፓስፖርቱን ይመልከቱ።",
      );
    case "RPC_UNAVAILABLE":
      return t(
        "We couldn’t reach the payment service. Check your connection and try again.",
        "የክፍያ አገልግሎቱን ማግኘት አልተቻለም። የኢንተርኔት ግንኙነትዎን አይተው ይድገሙ።",
      );
    default:
      return t(
        "Checkout is unavailable. Check your connection and try again.",
        "ግዢውን ማጠናቀቅ አልተቻለም። ግንኙነትዎን ተመልክተው ይድገሙ።",
      );
  }
}

export function canRetrySamePayment(code: string) {
  return [
    "CONFIRMATION_PENDING",
    "RPC_UNAVAILABLE",
    "SERVICE_UNAVAILABLE",
  ].includes(code);
}

export function rememberPurchase(
  itemId: string,
  pending: PendingPurchase | null,
) {
  try {
    const key = "tibeb.pending." + itemId;
    if (pending) sessionStorage.setItem(key, JSON.stringify(pending));
    else sessionStorage.removeItem(key);
  } catch {
    // In-memory recovery remains available when a browser disables storage.
  }
}

export function readPending(itemId: string): PendingPurchase | null {
  try {
    const raw = sessionStorage.getItem("tibeb.pending." + itemId);
    const parsed = raw && pendingSchema.safeParse(JSON.parse(raw) as unknown);
    return parsed && parsed.success && parsed.data.itemId === itemId
      ? parsed.data
      : null;
  } catch {
    return null;
  }
}
