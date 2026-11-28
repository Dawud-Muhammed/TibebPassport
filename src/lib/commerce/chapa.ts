import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { getPublicEnv } from "@/lib/env-public";
import { ApiError } from "@/lib/security/api";
import type { Order } from "./model";

const unavailable = () =>
  new ApiError(
    503,
    "CHECKOUT_OFFLINE",
    "Test checkout is unavailable. Your cart is saved.",
  );
function testKey() {
  const key = process.env.CHAPA_SECRET_KEY ?? "";
  if (!/^CHASECK_TEST-[A-Za-z0-9_-]+$/.test(key)) throw unavailable();
  return key;
}
export function checkoutConfig() {
  const key = testKey(),
    secret = process.env.CHAPA_WEBHOOK_SECRET;
  if (!secret) throw unavailable();
  let mappings: unknown;
  try {
    mappings = JSON.parse(process.env.CHAPA_SUBACCOUNTS_JSON || "{}");
  } catch {
    throw unavailable();
  }
  const parsed = z.record(z.string(), z.uuid()).safeParse(mappings);
  if (!parsed.success || !Object.keys(parsed.data).length) throw unavailable();
  return { key, secret, subaccounts: parsed.data };
}
export function webhookAuthentic(
  raw: Buffer,
  headers: Headers,
  secret: string,
) {
  const matches = (signature: string | null, body: Buffer | string) => {
    if (!signature || !/^[0-9a-f]{64}$/i.test(signature)) return false;
    return timingSafeEqual(
      Buffer.from(signature, "hex"),
      createHmac("sha256", secret).update(body).digest(),
    );
  };
  if (!secret) return false;
  return (
    matches(headers.get("x-chapa-signature"), raw) ||
    matches(headers.get("chapa-signature"), raw) ||
    matches(headers.get("chapa-signature"), secret)
  );
}
const envelope = z.object({
  status: z.literal("success"),
  data: z.unknown().optional(),
});
async function chapa(path: string, method = "GET", body?: unknown) {
  const form = body instanceof URLSearchParams;
  const key = testKey();
  const result = await fetch("https://api.chapa.co/v1/" + path, {
    method,
    headers: {
      authorization: "Bearer " + key,
      "content-type": form
        ? "application/x-www-form-urlencoded"
        : "application/json",
    },
    body: form
      ? body.toString()
      : body === undefined
        ? undefined
        : JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
    redirect: "error",
    cache: "no-store",
  });
  if (!result.ok)
    throw new ApiError(
      502,
      "CHAPA_UNAVAILABLE",
      "Chapa could not confirm this request. Check your order again shortly.",
    );
  const parsed = envelope.safeParse(await result.json());
  if (!parsed.success)
    throw new ApiError(
      502,
      "CHAPA_UNAVAILABLE",
      "Chapa could not confirm this request. Check your order again shortly.",
    );
  return parsed.data.data;
}
export const callbackToken = (id: string) =>
  createHmac("sha256", process.env.CHAPA_WEBHOOK_SECRET ?? "")
    .update("callback.v1|" + id)
    .digest("hex");
export async function initialize(order: Order) {
  const { NEXT_PUBLIC_APP_URL: origin } = getPublicEnv();
  const [first, ...rest] = order.delivery.recipient.trim().split(/\s+/);
  const response = await chapa("transaction/initialize", "POST", {
    amount: (order.total / 100).toFixed(2),
    currency: "ETB",
    email: order.delivery.email,
    first_name: first,
    last_name: rest.join(" ") || first,
    tx_ref: order.ref,
    return_url: origin + "/orders?returned=" + order.id,
    callback_url:
      origin +
      "/api/commerce/callback/" +
      order.id +
      "/" +
      callbackToken(order.id),
    subaccounts: {
      id: order.subaccount,
      split_type: "flat",
      split_value: order.commission / 100,
    },
  });
  return z
    .object({
      checkout_url: z.url().refine((value) => {
        const u = new URL(value);
        return (
          u.protocol === "https:" &&
          u.hostname === "checkout.chapa.co" &&
          !u.username &&
          !u.password &&
          !u.port
        );
      }),
    })
    .parse(response).checkout_url;
}
function minorValue(value: number | string) {
  const text = String(value);
  if (!/^\d{1,13}(?:\.\d{1,2}0*)?$/.test(text)) return NaN;
  const [whole, cents = ""] = text.split(".");
  return Number(whole) * 100 + Number(cents.slice(0, 2).padEnd(2, "0"));
}
const providerAmount = z.union([z.number(), z.string()]);
export function verifiedPayment(
  data: unknown,
  order: Pick<Order, "ref" | "total">,
) {
  const p = z
    .object({
      tx_ref: z.string(),
      status: z.string(),
      mode: z.literal("test"),
      currency: z.literal("ETB"),
      amount: providerAmount,
      charge: providerAmount.nullish(),
      reference: z.string().min(1).max(180).nullable().optional(),
    })
    .parse(data);
  if (
    p.tx_ref !== order.ref ||
    minorValue(p.amount) !== order.total ||
    (p.status === "success" && !p.reference)
  )
    throw new Error("Payment details do not match the order.");
  const fee = p.charge == null ? undefined : minorValue(p.charge);
  return {
    ...p,
    providerFee:
      fee !== undefined && Number.isSafeInteger(fee) ? fee : undefined,
  };
}
export const verifyPayment = async (order: Order) =>
  verifiedPayment(await chapa("transaction/verify/" + order.ref), order);
export const cancelPayment = async (order: Order) => {
  await chapa("transaction/cancel/" + order.ref, "PUT");
};
export async function startRefund(order: Order) {
  if (!order.providerRef)
    throw new Error("Missing confirmed charge reference.");
  return z.object({ ref_id: z.string().min(1).max(180) }).parse(
    await chapa(
      "refund/" + encodeURIComponent(order.providerRef),
      "POST",
      new URLSearchParams({
        reference: "refund-" + order.ref,
        reason: "Order cancelled",
        amount: (order.total / 100).toFixed(2),
      }),
    ),
  ).ref_id;
}
export async function checkRefund(order: Order) {
  if (!order.refundRef) throw new Error("Missing refund reference.");
  const data = z
    .object({
      ref_id: z.string(),
      payment_reference: z.string(),
      amount: providerAmount,
      currency: z.literal("ETB"),
      status: z.string(),
    })
    .parse(
      await chapa("refund/" + encodeURIComponent(order.refundRef) + "/verify"),
    );
  if (
    data.ref_id !== order.refundRef ||
    data.payment_reference !== order.providerRef ||
    minorValue(data.amount) !== order.total
  )
    throw new Error("Refund details do not match.");
  return data.status;
}
