import Link from "next/link";
import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import {
  directory,
  categoryLabel,
  extractFilters,
  filterListings,
  type ShopParams,
} from "@/lib/community/catalog";
import { ListingGrid } from "@/components/listing-grid";
import "./shop.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Shop", "ገበያ") + " · Tibeb Passport" };
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<ShopParams>;
}) {
  const { t, locale } = await getT();
  const { listings, unavailable } = await directory(locale);
  const filters = extractFilters(await searchParams);
  const matching = filterListings(listings, filters, locale);
  const active = Object.values(filters).some(Boolean);
  const unique = (values: string[]) =>
    [...new Set(values.filter(Boolean))].sort((a, b) =>
      a.localeCompare(b, locale),
    );
  const coops = new Map(
    listings
      .filter((i) => i.cooperativeName)
      .map((i) => [i.cooperativeId, i.cooperativeName]),
  );
  return (
    <main className="shop-page">
      <header className="gallery-heading">
        <h1>{t("Shop", "ገበያ")}</h1>
        <p>
          {t(
            "Find a piece by its material, maker or place of origin.",
            "ዕቃውን በግብዓቱ፣ በሠሪው ወይም በተሠራበት ቦታ ይፈልጉ።",
          )}
        </p>
      </header>
      <form
        className="gallery-search"
        action="/shop"
        method="get"
        role="search"
      >
        <label className="search-label">
          {t("Search crafts", "የእጅ ሥራ ይፈልጉ")}
          <input
            type="search"
            name="q"
            maxLength={120}
            defaultValue={filters.q}
            placeholder={t("Name, maker or material", "ስም፣ ሠሪ ወይም ግብዓት")}
          />
        </label>
        <details
          open={
            Object.entries(filters).some(
              ([k, v]) => k !== "q" && v.length > 0,
            ) || undefined
          }
        >
          <summary>{t("Filters", "ማጣሪያዎች")}</summary>
          <div className="filter-fields">
            <label>
              {t("Category", "ምድብ")}
              <select name="category" defaultValue={filters.category}>
                <option value="">{t("All categories", "ሁሉም ምድቦች")}</option>
                {unique(listings.map((x) => x.category)).map((v) => (
                  <option key={v} value={v}>
                    {categoryLabel(v, locale)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Region", "ክልል")}
              <select name="region" defaultValue={filters.region}>
                <option value="">{t("All regions", "ሁሉም ክልሎች")}</option>
                {unique(listings.map((x) => x.region)).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
            <label>
              {t("Cooperative", "ማኅበር")}
              <select name="cooperative" defaultValue={filters.cooperative}>
                <option value="">{t("All cooperatives", "ሁሉም ማኅበራት")}</option>
                {[...coops].map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("Minimum birr", "ዝቅተኛ ዋጋ በብር")}
              <input
                name="min"
                type="number"
                min="0"
                step=".01"
                defaultValue={filters.min}
              />
            </label>
            <label>
              {t("Maximum birr", "ከፍተኛ ዋጋ በብር")}
              <input
                name="max"
                type="number"
                min="0"
                step=".01"
                defaultValue={filters.max}
              />
            </label>
          </div>
        </details>
        <div className="gallery-controls">
          <button type="submit" className="tp-button tp-primary">
            {t("Search", "ፈልግ")}
          </button>
          {active && (
            <Link prefetch={false} href="/shop">
              {t("Clear filters", "ማጣሪያዎችን አጽዳ")}
            </Link>
          )}
        </div>
      </form>
      {unavailable && (
        <p role="status">
          {t(
            "Some listings could not be loaded. Refresh to try again.",
            "አንዳንድ ዕቃዎች ሊጫኑ አልቻሉም። ገጹን ያድሱ።",
          )}
        </p>
      )}
      {matching.length > 0 ? (
        <ListingGrid rows={matching} locale={locale} />
      ) : (
        <p className="gallery-empty">
          {t("No crafts match these filters.", "ከእነዚህ ማጣሪያዎች ጋር የሚዛመድ ዕቃ የለም።")}
        </p>
      )}
    </main>
  );
}
