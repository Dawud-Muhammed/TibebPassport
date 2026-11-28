import "server-only";
import { z } from "zod";
import { zoneSchema, type Zone } from "./delivery-rates";
export function pickupPoints(): Record<string, string> {
  const raw = process.env.TIBEB_PICKUP_POINTS_JSON;
  if (!raw) return {};
  return z
    .record(z.string(), z.string().trim().min(5).max(350))
    .parse(JSON.parse(raw));
}

const defaultAddis: Zone = {
  id: "addis",
  label: { en: "Addis Ababa · sample rate", am: "አዲስ አበባ · የናሙና ዋጋ" },
  countryCode: "ET",
  region: "Addis Ababa",
  baseMinor: 5000,
  perKgMinor: 1500,
  maxGrams: 10000000,
};
export function shippingConfig() {
  const raw = process.env.TIBEB_DELIVERY_ZONES_JSON;
  const configured = raw
    ? z
        .record(
          z.string(),
          z
            .array(zoneSchema)
            .max(40)
            .refine(
              (zones) => new Set(zones.map((z) => z.id)).size === zones.length,
            ),
        )
        .parse(JSON.parse(raw))
    : null;
  if (!configured || !Object.keys(configured).length)
    return () => [defaultAddis];
  return (cooperativeId: string) => configured[cooperativeId] ?? [];
}
const sellerSchema = z.object({
  businessName: z.string().trim().min(2).max(140),
  taxNumber: z.string().trim().min(2).max(60),
  taxBps: z.int().min(0).max(10000),
});
export function invoiceSellers() {
  const raw = process.env.TIBEB_INVOICE_SELLERS_JSON;
  return raw ? z.record(z.string(), sellerSchema).parse(JSON.parse(raw)) : {};
}
