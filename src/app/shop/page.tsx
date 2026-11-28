import type { Metadata } from "next";
import { sampleItem } from "../../../seed/demo";
import { LinkButton, SampleDataBadge } from "@/components/ui";
import { getServerEnv } from "@/lib/env";
import { getT } from "@/lib/i18n/server";
import { getStore } from "@/lib/store";
import { CraftImage, localized, Price } from "./presentation";
import "./shop.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t("Shop", "ገበያ") + " · Tibeb Passport" };
}

export default async function ShopPage() {
  const { t, locale } = await getT();
  const items = await getStore()
    .list("items")
    .catch(() => null);
  const listings =
    items?.filter((item) => item.listed && item.assetAddress) ?? [];
  const preview = listings.length === 0;
  const percentage = getServerEnv().TIBEB_COMMISSION_BPS / 100;
  return (
    <main className="shop-page">
      <header className="shop-heading">
        <h1>{t("Shop", "ገበያ")}</h1>
        <p>
          {t(
            "Handmade scarves from Ethiopian cooperatives. Read a maker’s story and check the passport before you buy.",
            "በኢትዮጵያ ማኅበራት በእጅ የተሠሩ ሻርፖች። ከመግዛትዎ በፊት የሠሪውን ታሪክ ያንብቡና ፓስፖርቱን ያረጋግጡ።",
          )}
        </p>
      </header>
      {preview && (
        <p className="shop-notice">
          {items
            ? t(
                "No scarves are listed for sale yet. Explore the sample scarf below.",
                "እስካሁን ለሽያጭ የቀረበ ሻርፕ የለም። ከታች ያለውን የናሙና ሻርፕ ይመልከቱ።",
              )
            : t(
                "The shop listings could not be loaded. You can still explore the sample scarf.",
                "የገበያውን ዝርዝር መጫን አልተቻለም። የናሙናውን ሻርፕ መመልከት ይችላሉ።",
              )}
        </p>
      )}
      {(preview ? [sampleItem] : listings).map((item) => (
        <article key={item.id} className="shop-row">
          <CraftImage item={item} locale={locale} />
          <div className="shop-copy stack">
            {item.sampleData && <SampleDataBadge locale={locale} />}
            <h2>{localized(item.title, locale)}</h2>
            <p>{localized(item.materials, locale)}</p>
            <Price etb={item.priceEtb} locale={locale} />
            <LinkButton href={"/shop/" + item.id}>
              {preview
                ? t("Explore the sample scarf", "የናሙናውን ሻርፕ ይመልከቱ")
                : t("View scarf", "ሻርፑን ይመልከቱ")}
            </LinkButton>
          </div>
        </article>
      ))}
      <p className="shop-terms">
        {t(
          `Cooperatives list for free. Tibeb takes a ${percentage}% commission only when a scarf sells here. Purchases use Devnet test SOL.`,
          `ማኅበራት ዕቃቸውን በነጻ ያቀርባሉ። ጥበብ ${percentage}% ኮሚሽን የሚቀበለው ሻርፕ እዚህ ሲሸጥ ብቻ ነው። ግዢዎች በዴቭኔት የሙከራ SOL ይከፈላሉ።`,
        )}
      </p>
    </main>
  );
}
