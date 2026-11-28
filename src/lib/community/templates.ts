import "server-only";
import { z } from "zod";
import {
  readPrivateState,
  updatePrivateState,
} from "@/lib/store/private-state";
import { timelineSteps } from "@/lib/commerce/model";
import type { Locale } from "@/lib/i18n";
const copy = z.object({
  en: z.string().trim().min(1).max(280),
  am: z.string().trim().min(1).max(280),
});
const schema = z.partialRecord(z.enum(timelineSteps), copy);
const initial = (): z.output<typeof schema> => ({});
export function orderTemplates() {
  return readPrivateState("order-templates", schema, initial);
}
export async function renderOrderMessage(
  step: string,
  locale: Locale,
  fallback: string,
) {
  const key = z.enum(timelineSteps).safeParse(step);
  if (!key.success) return fallback;
  return (await orderTemplates())[key.data]?.[locale] ?? fallback;
}
export async function setOrderTemplate(step: string, en: string, am: string) {
  const key = z.enum(timelineSteps).parse(step);
  await updatePrivateState("order-templates", schema, initial, (s) => {
    if (!en.trim() && !am.trim()) delete s[key];
    else s[key] = copy.parse({ en, am });
  });
}
