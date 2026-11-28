import { z } from "zod";
export const zoneId = z
  .string()
  .regex(/^[a-z][a-z0-9-]{0,39}$/)
  .refine((id) => id !== "pickup");
export const zoneSchema = z.object({
  id: zoneId,
  label: z.object({
    en: z.string().trim().min(2).max(90),
    am: z.string().trim().min(2).max(90),
  }),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  region: z.string().trim().min(2).max(80),
  baseMinor: z.int().nonnegative().max(100_000_000),
  perKgMinor: z.int().nonnegative().max(100_000_000),
  maxGrams: z.int().min(1).max(10000000),
});
export type Zone = z.infer<typeof zoneSchema>;
export function zoneCost(zone: Zone, grams: number) {
  return zone.baseMinor + Math.ceil(grams / 1000) * zone.perKgMinor;
}
export function taxCost(subtotal: number, rate: number) {
  return Number((BigInt(subtotal) * BigInt(rate) + 5000n) / 10000n);
}
