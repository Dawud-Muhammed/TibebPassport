import "server-only";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";
import {
  readPrivateState,
  updatePrivateState,
} from "@/lib/store/private-state";
import { categories } from "@/lib/marketplace/product-model";
export const rateSchema = z.int().min(0).max(10000);
const rulesSchema = z.object({
  cooperatives: z.record(z.uuid(), rateSchema),
  categories: z.partialRecord(z.enum(categories), rateSchema),
});
export type CommissionRules = {
  cooperatives: Record<string, number>;
  categories: Partial<Record<string, number>>;
};
const defaults = (): z.infer<typeof rulesSchema> => ({
  cooperatives: {},
  categories: {},
});
export function readCommissionRules() {
  return readPrivateState("commission-rules", rulesSchema, defaults);
}
export function commissionRate(
  rules: CommissionRules,
  coopId: string,
  category: string,
) {
  return (
    rules.cooperatives[coopId] ??
    rules.categories[category] ??
    getServerEnv().TIBEB_COMMISSION_BPS
  );
}
export async function saveCommissionRule(
  kind: "cooperative" | "category",
  key: string,
  rate: number | null,
) {
  const validatedRate = rate === null ? null : rateSchema.parse(rate);
  await updatePrivateState("commission-rules", rulesSchema, defaults, (s) => {
    const table: Record<string, number | undefined> =
      kind === "cooperative" ? s.cooperatives : s.categories;
    const id =
      kind === "cooperative"
        ? z.uuid().parse(key)
        : z.enum(categories).parse(key);
    if (validatedRate === null) delete table[id];
    else table[id] = validatedRate;
  });
}
