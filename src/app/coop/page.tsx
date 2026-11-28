import { CoopGate } from "@/components/coop-actions";
import { DemoBanner } from "@/components/coop-status";
import { LinkButton } from "@/components/ui";
import { consoleAccess } from "@/lib/domain/console";
import { getT } from "@/lib/i18n/server";

export default async function CooperativePage() {
  const [{ allowed, open }, { t, locale }] = await Promise.all([
    consoleAccess(),
    getT(),
  ]);
  return (
    <main className="coop-main">
      <div className="coop-entry">
        <h1>{t("For makers", "ለባለሙያዎች")}</h1>
        <p>
          {t(
            "Give each craft a passport. Add the maker’s story and print a tag that shoppers can scan.",
            "ለእያንዳንዱ የእጅ ሥራ ፓስፖርት ይፍጠሩ። የሠራውን ባለሙያ ታሪክ ያክሉና ገዢዎች በስልካቸው የሚቃኙትን መለያ ያትሙ።",
          )}
        </p>
        {open && <DemoBanner locale={locale} />}
        {allowed ? (
          <LinkButton href="/coop/items">
            {t("View our crafts", "የማኅበሩን ሥራዎች ይመልከቱ")}
          </LinkButton>
        ) : (
          <CoopGate locale={locale} />
        )}
      </div>
    </main>
  );
}
