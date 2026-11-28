import { z } from "zod";
import { zoneId } from "./delivery-rates";
import { addressSchema, idSchema } from "@/lib/domain/schemas";

export const cartSchema = z
  .array(z.strictObject({ itemId: idSchema, quantity: z.int().min(1).max(10) }))
  .min(1)
  .max(12)
  .refine(
    (rows) => new Set(rows.map((row) => row.itemId)).size === rows.length,
  );
export type Cart = z.infer<typeof cartSchema>;
export const deliverySchema = z
  .strictObject({
    recipient: z.string().trim().min(2).max(90),
    email: z.email().max(200),
    phone: z.string().regex(/^\+?[\d ()-]{8,22}$/),
    method: z.union([z.literal("pickup"), zoneId]),
    region: z.string().trim().max(80).optional(),
    city: z.string().trim().max(90).optional(),
    country: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
    address: z.string().trim().max(350),
    notes: z.string().trim().max(350),
    gift: z.string().trim().max(350),
    notify: z.boolean().optional(),
  })
  .refine((d) => d.method === "pickup" || d.address.length >= 5, {
    message: "Enter a delivery address.",
  });
export const quoteLineSchema = z.object({
  itemId: idSchema,
  title: z.string().min(1).max(160),
  image: z
    .string()
    .regex(/^\/api\/media\/[a-f0-9]{64}$/)
    .optional(),
  unitId: idSchema,
  assetAddress: addressSchema,
  priceMinor: z.int().positive(),
  commissionBps: z.int().min(0).max(10000).optional(),
  weightGrams: z.int().nonnegative(),
});
const amount = z.int().nonnegative();
export const timelineSteps = [
  "placed",
  "paid",
  "accepted",
  "packed",
  "shipped",
  "delivered",
  "expired",
  "failed",
  "cancelled",
  "refund_requested",
  "refunded",
  "dispute_opened",
  "dispute_closed",
] as const;
export const orderSchema = z.object({
  id: z.uuid(),
  groupId: z.uuid(),
  buyerId: z.string(),
  requestId: z.uuid(),
  requestDigest: z.string().optional(),
  coopId: idSchema,
  coopName: z.string().max(120).optional(),
  ref: z.string().regex(/^tb-[a-f0-9]{32}$/),
  lines: z.array(quoteLineSchema).min(1),
  delivery: deliverySchema,
  pickupPoint: z.string().optional(),
  destination: z
    .object({
      label: z.object({ en: z.string(), am: z.string() }),
      countryCode: z.string(),
      region: z.string(),
    })
    .optional(),
  invoiceSeller: z
    .object({
      businessName: z.string(),
      taxNumber: z.string(),
      taxBps: z.int(),
    })
    .optional(),
  customs: z
    .object({
      carrier: z.string(),
      declaration: z.string(),
      originCertificate: z.string(),
    })
    .optional(),
  contacts: z
    .object({
      language: z.enum(["en", "am"]),
      email: z.email().optional(),
      phone: z.string().optional(),
    })
    .optional(),
  notices: z
    .record(
      z.string(),
      z.object({
        status: z.enum(["sending", "accepted", "unknown", "retry"]),
        at: z.number(),
        attempts: z.int(),
        providerId: z.string().optional(),
      }),
    )
    .default({}),
  subtotal: amount,
  deliveryCost: amount,
  tax: amount,
  total: amount,
  commission: amount,
  subaccount: z.uuid(),
  payment: z.enum(["pending", "paid", "failed", "expired", "refunded"]),
  status: z.enum([
    "placed",
    "paid",
    "accepted",
    "packed",
    "shipped",
    "delivered",
    "cancelled",
  ]),
  created: z.number(),
  paidAt: z.number().optional(),
  paymentReview: z.boolean().default(false),
  lastChecked: z.number().default(0),
  checkout: z.url().optional(),
  initStarted: z.number().optional(),
  providerRef: z.string().optional(),
  refundRef: z.string().optional(),
  refundPending: z.boolean().default(false),
  refundAttempt: z.number().optional(),
  refundReversed: z.boolean().default(false),
  code: z.string().regex(/^\d{6}$/),
  codeAttempts: z.number().default(0),
  lastCodeAttempt: z.number().optional(),
  tracking: z.string().optional(),
  dispute: z
    .object({
      opened: z.number(),
      buyerNote: z.string(),
      sellerNote: z.string().optional(),
      resolution: z.string().optional(),
    })
    .optional(),
  timeline: z.array(
    z.object({
      step: z.enum(timelineSteps),
      at: z.number(),
      actor: z.string(),
    }),
  ),
  transfers: z.record(z.string(), z.string()).default({}),
  claims: z
    .record(
      z.string(),
      z.object({ address: addressSchema, confirmed: z.boolean() }),
    )
    .default({}),
});
export type Order = z.infer<typeof orderSchema>;
export type Payment = Order["payment"];
const ledgerSchema = z.object({
  id: z.string(),
  orderId: z.uuid(),
  at: z.number(),
  kind: z.enum(["charge", "refund"]),
  grossMinor: z.int(),
  commissionMinor: z.int(),
  cooperativeGrossMinor: z.int(),
  providerReference: z.string(),
  providerFeeMinor: z.int().nonnegative().optional(),
});
export const commerceSchema = z.object({
  orders: z.array(orderSchema),
  ledger: z.array(ledgerSchema),
});
export type CommerceState = z.infer<typeof commerceSchema>;
export const initialCommerce = (): CommerceState => ({
  orders: [],
  ledger: [],
});
export type Actor = {
  id: string;
  role: string;
  cooperativeId?: string;
  email?: string;
  phone?: string;
  language?: "en" | "am";
};
export function isStaff(user: Actor, order: Order) {
  return (
    user.cooperativeId === order.coopId &&
    ["cooperative_owner", "cooperative_staff"].includes(user.role)
  );
}
export function canManage(user: Actor) {
  return ["admin", "support"].includes(user.role);
}
export function canView(user: Actor, order: Order) {
  return user.id === order.buyerId || isStaff(user, order) || canManage(user);
}
export function holdsStock(order: Order, now = Date.now()) {
  if (
    order.payment === "pending" &&
    !order.initStarted &&
    now - order.created >= 3600000
  )
    return false;
  return (
    order.payment !== "refunded" &&
    order.payment !== "expired" &&
    order.payment !== "failed"
  );
}
export function event(
  order: Order,
  step: (typeof timelineSteps)[number],
  actor: string,
  at = Date.now(),
) {
  order.timeline.push({ step, actor, at });
}
export function recordPayment(
  state: CommerceState,
  order: Order,
  reference: string,
  at: number,
  providerFee?: number,
) {
  if (order.payment === "paid" || order.payment === "refunded") return;
  if (order.payment !== "pending" || order.status !== "placed")
    throw new Error("Unexpected payment. Reconciliation required.");
  order.payment = "paid";
  order.status = "paid";
  order.providerRef = reference;
  order.paidAt = at;
  event(order, "paid", "chapa", at);
  recordLedger(state, order, "charge", reference, at, providerFee);
}
export function recordRefund(
  state: CommerceState,
  order: Order,
  reference: string,
  at: number,
) {
  if (order.payment === "refunded") return;
  if (
    order.payment !== "paid" ||
    !order.refundPending ||
    order.refundRef !== reference
  )
    throw new Error("Unexpected refund.");
  order.payment = "refunded";
  order.status = "cancelled";
  order.refundPending = false;
  event(order, "refunded", "chapa", at);
  recordLedger(state, order, "refund", reference, at);
}
function recordLedger(
  state: CommerceState,
  order: Order,
  kind: "charge" | "refund",
  reference: string,
  at: number,
  providerFeeMinor?: number,
) {
  const sign = kind === "refund" ? -1 : 1;
  state.ledger.push({
    id: order.id + "-" + kind,
    orderId: order.id,
    kind,
    at,
    grossMinor: sign * order.total,
    commissionMinor: sign * order.commission,
    cooperativeGrossMinor: sign * (order.total - order.commission),
    providerReference: reference,
    providerFeeMinor,
  });
}
export function etb(minor: number) {
  return new Intl.NumberFormat("en-ET", {
    style: "currency",
    currency: "ETB",
  }).format(minor / 100);
}
