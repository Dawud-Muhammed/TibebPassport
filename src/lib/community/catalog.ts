import "server-only";
import {
  sampleItem,
  sampleCooperativeName,
  sampleMaker,
} from "../../../seed/demo";
import { getStore } from "@/lib/store";
import { categoryLabels } from "@/lib/marketplace/product-model";
import { listCommerceProducts } from "@/lib/marketplace/products";
import type { Locale } from "@/lib/i18n";

export type Listing = {
  key: string;
  href: string;
  title: string;
  category: string;
  materials: string;
  image: string;
  cooperativeId: string;
  cooperativeName: string;
  region: string;
  makerId: string;
  makerName: string;
  makerRegion: string;
  makerPhoto?: string;
  skills?: string;
  years?: number;
  story: string;
  price: number;
  sample: boolean;
  practice: boolean;
  soldOut: boolean;
  availabilityUnknown?: boolean;
};

export async function directory(locale: Locale, includeSampleProfile = false) {
  const store = getStore();
  const [commerce, items, cooperatives, makers] = await Promise.all([
    listCommerceProducts().catch(() => null),
    store.list("items").catch(() => null),
    store.list("cooperatives").catch(() => null),
    store.list("makers").catch(() => null),
  ]);
  const local = (text: { en: string; am?: string }) => text[locale] ?? text.en;
  const current: Listing[] = (commerce ?? []).map((p) => ({
    key: "product/" + p.id,
    href: "/products/" + encodeURIComponent(p.id),
    title: p.title,
    category: p.category,
    materials: p.materials,
    image: p.image,
    cooperativeId: p.cooperativeId,
    cooperativeName: p.cooperativeName,
    region: p.region,
    makerId: p.makerId,
    makerName: p.makerFirstName,
    makerRegion: p.makerRegion,
    makerPhoto: p.makerPhoto,
    skills: p.skills,
    years: p.practiceYears,
    story: p.makerStory,
    price: p.priceEtb,
    sample: false,
    practice: false,
    soldOut: p.status === "sold_out",
    availabilityUnknown: p.status === "availability_unknown",
  }));
  const legacy = (items ?? []).filter(
    (i) => !i.id.startsWith("unit-") && i.listed && i.assetAddress,
  );
  if (
    !legacy.length ||
    (includeSampleProfile && !legacy.some((row) => row.id === sampleItem.id))
  )
    legacy.push(sampleItem);
  for (const item of legacy) {
    const maker =
      makers?.find((m) => m.id === item.makerId) ??
      (item.makerId === sampleMaker.id ? sampleMaker : undefined);
    const coop = cooperatives?.find((c) => c.id === item.cooperativeId);
    const category = /scarf|textile|weav|netela/i.test(item.craft.en)
      ? "textile"
      : local(item.craft);
    current.push({
      key: "practice/" + item.id,
      href: "/shop/" + encodeURIComponent(item.id),
      title: local(item.title),
      category,
      materials: local(item.materials),
      image: item.image,
      cooperativeId: item.cooperativeId,
      cooperativeName: coop
        ? local(coop.name)
        : item.cooperativeId === sampleItem.cooperativeId
          ? local(sampleCooperativeName)
          : "",
      region: maker ? local(maker.region) : "",
      makerId: item.makerId,
      makerName: maker ? local(maker.firstName) : "",
      makerRegion: maker ? local(maker.region) : "",
      years: maker?.practiceYears,
      story: local(item.story),
      price: item.priceEtb,
      sample: item.sampleData,
      practice: true,
      soldOut: false,
    });
  }
  return {
    listings: current,
    unavailable: commerce === null || items === null,
  };
}

export function categoryLabel(key: string, locale: Locale) {
  return Object.hasOwn(categoryLabels, key)
    ? categoryLabels[key as keyof typeof categoryLabels][
        locale === "en" ? 0 : 1
      ]
    : key;
}

export type ShopParams = Record<string, string | string[] | undefined>;
export function extractFilters(query: ShopParams) {
  function one(key: string) {
    const v = query[key];
    return typeof v === "string" ? v.trim().slice(0, 120) : "";
  }
  return {
    q: one("q"),
    category: one("category"),
    region: one("region"),
    cooperative: one("cooperative"),
    min: one("min"),
    max: one("max"),
  };
}
export function filterListings(
  rows: Listing[],
  filters: ReturnType<typeof extractFilters>,
  locale: Locale,
) {
  const query = filters.q.toLocaleLowerCase(locale);
  return rows.filter(
    (row) =>
      (!query ||
        [
          row.title,
          row.materials,
          row.makerName,
          row.cooperativeName,
          row.region,
          categoryLabel(row.category, locale),
        ].some((text) => text.toLocaleLowerCase(locale).includes(query))) &&
      (!filters.category || row.category === filters.category) &&
      (!filters.region || row.region === filters.region) &&
      (!filters.cooperative || row.cooperativeId === filters.cooperative) &&
      (!filters.min || row.price >= Number(filters.min)) &&
      (!filters.max || row.price <= Number(filters.max)),
  );
}
