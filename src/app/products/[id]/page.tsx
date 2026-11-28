import Link from "next/link";
import { notFound } from "next/navigation";
import AddToCart from "@/components/cart-add";
import { ProductCommunity } from "@/components/product-community";
import { CraftImage, Price } from "@/app/shop/presentation";
import { getT } from "@/lib/i18n/server";
import { getPublicProduct } from "@/lib/marketplace/products";
import { getApprovedCooperative } from "@/lib/identity/service";
import { categoryLabels } from "@/lib/marketplace/product-model";
import "@/app/shop/shop.css";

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
    <main className="shop-page shop-item">
      <Link href="/shop" className="shop-back">
        ← {t("Back to shop", "ወደ ገበያ ይመለሱ")}
      </Link>
      <article className="shop-detail">
        <CraftImage src={p.image} title={p.title} locale={locale} />
        <div className="shop-copy stack">
          <p className="shop-origin">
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
          <div className="shop-offer">
            <Price etb={p.priceEtb} locale={locale} />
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
          </div>
          <dl className="shop-facts">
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
        </div>
      </article>
      <section className="shop-story">
        <h2>{t("Maker’s story", "የባለሙያው ታሪክ")}</h2>
        <div className="stack">
          <p>{p.makerStory}</p>
          <p>
            {t("Vouched for by", "ምስክርነት የሰጠው")}{" "}
            <Link href={"/cooperatives/" + encodeURIComponent(p.cooperativeId)}>
              {p.cooperativeName}
            </Link>
            {coop?.verifiedLevel &&
              " · " +
                (coop.verifiedLevel === "field_verified"
                  ? t(
                      "Papers and field visit checked",
                      "ሰነዶችና የመስክ ጉብኝት ተጣርተዋል",
                    )
                  : t("Papers checked", "ሰነዶች ተጣርተዋል"))}
          </p>
          {p.units[0] && (
            <Link
              className="shop-story-passport"
              href={"/p/" + p.units[0].assetAddress}
            >
              {t("Open a craft passport", "የዕቃውን ፓስፖርት ይክፈቱ")}
            </Link>
          )}
        </div>
      </section>
      <ProductCommunity itemId={id} locale={locale} />
    </main>
  );
}
