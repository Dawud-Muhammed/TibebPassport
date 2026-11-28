import type { Locale } from "@/lib/i18n";
import { community } from "./state";
export async function featuredEditorial(locale: Locale) {
  const s = await community().catch(() => null);
  const story = s?.stories.find((row) => row.featured && row.published);
  return story ? { id: story.id, ...story[locale] } : null;
}
