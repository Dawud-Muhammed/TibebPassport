import Link from "next/link";
import { notFound } from "next/navigation";
import AddToCart from "@/components/cart-add";
import { ProductCommunity } from "@/components/product-community";
import { DocumentImage } from "@/components/document-image";
import { getT } from "@/lib/i18n/server";
import { getPublicProduct } from "@/lib/marketplace/products";
import { getApprovedCooperative } from "@/lib/identity/service";
import { categoryLabels } from "@/lib/marketplace/product-model";
import "@/app/coop/catalog/catalog.css";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { t, locale }] = await Promise.all([params, getT()]);
  const p = await getPublicProduct(id);
  if (!p) notFound();
  const coop = await getApprovedCooperative(p.cooperativeId);
  return (
    <main className="catalogue public-product">
      <Link href="/shop">{t("Back to shop", "ወደ ገበያ ይመለሱ")}</Link>
      <div className="catalog-review">
        <DocumentImage
          className="catalog-hero-photo"
          src={p.image}
          width={880}
          height={740}
          eager
          alt={p.title}
        />
        <section className="stack">
          <p>
            {categoryLabels[p.category][locale === "am" ? 1 : 0]} ·{" "}
            {p.makerRegion}
          </p>
          <h1>{p.title}</h1>
          <p>
            {t("Made by", "የሠራው")}{" "}
            <Link href={"/makers/" + encodeURIComponent(p.makerId)}>
              {p.makerFirstName}
            </Link>
          </p>
          <strong className="catalog-price">
            {p.priceEtb.toLocaleString(locale)} {t("birr", "ብር")}
          </strong>
          {p.units.length ? (
            <>
              <p>
                {t(
                  `${p.units.length} available`,
                  `${p.units.length} ለሽያጭ ቀርቧል`,
                )}
              </p>
              <AddToCart itemId={p.id} locale={locale} />
            </>
          ) : (
            <p>
              {p.status === "availability_unknown"
                ? t(
                    "Availability could not be checked. Refresh to try again.",
                    "ተገኝነቱን ማረጋገጥ አልተቻለም። ገጹን ያድሱ።",
                  )
                : t("Currently unavailable", "በአሁኑ ጊዜ አይገኝም")}
            </p>
          )}
          <dl className="catalog-facts">
            {[
              [t("Materials", "ግብዓቶች"), p.materials],
              [t("Size", "መጠን"), p.size],
              [t("Weight", "ክብደት"), p.weightGrams + " " + t("g", "ግራም")],
              [t("Care", "አጠባበቅ"), p.care],
            ].map(([label, v]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <section className="catalog-story">
        <h2>{t("Maker’s story", "የባለሙያው ታሪክ")}</h2>
        <p>{p.makerStory}</p>
        <p>
          {t("Vouched for by", "ምስክርነት የሰጠው")}{" "}
          <Link href={"/cooperatives/" + encodeURIComponent(p.cooperativeId)}>
            {p.cooperativeName}
          </Link>
          {coop?.verifiedLevel &&
            " · " +
              (coop.verifiedLevel === "field_verified"
                ? t("Papers and field visit checked", "ሰነዶችና የመስክ ጉብኝት ተጣርተዋል")
                : t("Papers checked", "ሰነዶች ተጣርተዋል"))}
        </p>
        {p.units[0] && (
          <Link href={"/p/" + p.units[0].assetAddress}>
            {t("Open a craft passport", "የዕቃውን ፓስፖርት ይክፈቱ")}
          </Link>
        )}
      </section>
      <ProductCommunity itemId={id} locale={locale} />
    </main>
  );
}
