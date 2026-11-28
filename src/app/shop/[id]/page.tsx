import { ProductCommunity } from "@/components/product-community";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { sampleItem, sampleItemId, sampleMaker } from "../../../../seed/demo";
import { SampleDataBadge, Skeleton } from "@/components/ui";
import { addressSchema, idSchema } from "@/lib/domain/schemas";
import { priceBreakdown } from "@/lib/domain/pricing";
import { getServerEnv } from "@/lib/env";
import { getT } from "@/lib/i18n/server";
import { getStore } from "@/lib/store";
import { CraftImage, localized, Price } from "../presentation";
import { PurchaseStatus } from "./purchase-status";
import "../shop.css";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { t, locale } = await getT();
  const item =
    !id.startsWith("unit-") && idSchema.safeParse(id).success
      ? await getStore()
          .get("items", id)
          .catch(() => null)
      : null;
  const publicItem = item?.assetAddress
    ? item
    : id === sampleItemId
      ? sampleItem
      : null;
  return {
    title:
      (publicItem
        ? localized(publicItem.title, locale)
        : t("Scarf details", "የሻርፕ ዝርዝር")) + " · Tibeb Passport",
  };
}

export default async function ShopDetail({ params }: Props) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  if (id.startsWith("unit-")) {
    const product = /^unit-([a-f0-9-]{36})-/.exec(id)?.[1];
    if (product) redirect("/products/" + product);
    notFound();
  }
  const { t, locale } = await getT();
  const store = getStore();
  const lookup = await store.get("items", id).then(
    (item) => ({ item, failed: false }),
    () => ({ item: null, failed: true }),
  );
  const item = lookup.item?.assetAddress
    ? lookup.item
    : id === sampleItemId
      ? sampleItem
      : null;
  if (!item) {
    if (lookup.failed)
      return (
        <main className="shop-page stack">
          <h1>{t("Item details unavailable", "የዕቃው ዝርዝር አልተገኘም")}</h1>
          <p>{t("Refresh to try again.", "ለመሞከር ገጹን እንደገና ይጫኑ።")}</p>
        </main>
      );
    notFound();
  }
  const [doc, cooperative, maker] = await Promise.all([
    store.get("stories", id).catch(() => null),
    store.get("cooperatives", item.cooperativeId).catch(() => null),
    store.get("makers", item.makerId).catch(() => null),
  ]);
  const signedPath = doc && new URL(doc.external_url).pathname;
  const staged = addressSchema.safeParse(
    signedPath?.match(/^\/p\/([^/]+)$/)?.[1],
  );
  const address =
    item.assetAddress ?? (staged.success ? staged.data : undefined);
  const author =
    doc?.tibeb.maker ?? maker ?? (id === sampleItemId ? sampleMaker : null);
  const craft = doc?.tibeb.craft ?? item;
  const env = getServerEnv();
  const { priceLamports } = priceBreakdown(
    item.priceEtb,
    env.DEMO_ETB_PER_SOL,
    env.TIBEB_COMMISSION_BPS,
  );
  const sol = (priceLamports / 1e9).toLocaleString(locale, {
    maximumFractionDigits: 9,
  });
  return (
    <main className="shop-page shop-item">
      <Link className="shop-back" href="/shop" prefetch={false}>
        ← {t("Shop", "ገበያ")}
      </Link>
      <article className="shop-detail">
        <CraftImage
          src={item.image}
          title={localized(craft.title, locale)}
          locale={locale}
        />
        <div className="shop-copy stack">
          {(item.sampleData || doc?.tibeb.sampleData) && (
            <SampleDataBadge locale={locale} />
          )}
          <h1>{localized(craft.title, locale)}</h1>
          <div className="shop-offer">
            <Price etb={item.priceEtb} locale={locale} />
            <p>
              {t(
                `To try buying this craft, you pay ${sol} test SOL in free practice money.`,
                `ይህን ዕቃ መግዛት ለመሞከር በነፃ የሙከራ ገንዘብ ${sol} የሙከራ SOL ይከፍላሉ።`,
              )}
            </p>
          </div>
          <dl className="shop-facts">
            {author && (
              <div>
                <dt>{t("Made by", "የሠራው")}</dt>
                <dd>
                  <a
                    className="shop-profile-link"
                    href={"/makers/" + item.makerId}
                  >
                    {localized(author.firstName, locale)}
                  </a>{" "}
                  · {localized(author.region, locale)}
                </dd>
              </div>
            )}
            <div>
              <dt>{t("Craft", "የእጅ ሥራ")}</dt>
              <dd>{localized(craft.craft, locale)}</dd>
            </div>
            <div>
              <dt>{t("Materials", "ግብዓቶች")}</dt>
              <dd>{localized(craft.materials, locale)}</dd>
            </div>
            <div>
              <dt>{t("Hours to make", "የሥራ ሰዓት")}</dt>
              <dd>{craft.hoursToMake.toLocaleString(locale)}</dd>
            </div>
          </dl>
          <Suspense
            fallback={
              <Skeleton
                label={t("Checking the passport", "ፓስፖርቱን በማረጋገጥ ላይ")}
              />
            }
          >
            <PurchaseStatus
              item={item}
              cooperative={cooperative}
              address={address}
              locale={locale}
            />
          </Suspense>
        </div>
      </article>
      <section className="shop-story" id="maker-story">
        <h2>{t("The maker’s story", "የሠሪው ታሪክ")}</h2>
        <p>{localized(doc?.tibeb.story ?? item.story, locale)}</p>
      </section>
      <ProductCommunity itemId={id} locale={locale} practice />
    </main>
  );
}
