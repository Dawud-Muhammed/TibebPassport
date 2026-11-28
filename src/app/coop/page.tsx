import { DocumentImage } from "@/components/document-image";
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
    <main className="coop-main cooperative-landing">
      <section className="coop-studio">
        <div className="coop-entry">
          <h1>{t("For makers", "ለባለሙያዎች")}</h1>
          <p>
            {t(
              "Give each craft a passport. Add the maker’s story and print a tag that shoppers can scan.",
              "ለእያንዳንዱ የእጅ ሥራ ፓስፖርት ይፍጠሩ። የሠራውን ባለሙያ ታሪክ ያክሉና ገዢዎች በስልካቸው የሚቃኙትን መለያ ያትሙ።",
            )}
          </p>
          <div className="actions">
            <LinkButton href="/coop/catalog">
              {t("Manage shop crafts", "የገበያ ዕቃዎችን ያስተዳድሩ")}
            </LinkButton>
            <LinkButton variant="secondary" href="/apply">
              {t("Register your cooperative", "ማኅበርዎን ይመዝግቡ")}
            </LinkButton>
          </div>
        </div>
        <DocumentImage
          className="coop-studio-image"
          src="/demo/workshop-studio.webp"
          width={780}
          height={520}
          eager
          alt={t(
            "A model of a weaver guiding a shuttle through cotton threads",
            "በጥጥ ክሮች መካከል መወርወሪያ የሚመራ ሸማኔ ሞዴል",
          )}
        />
      </section>
      <details className="coop-practice">
        <summary>{t("Try the practice workshop", "የሙከራ አውደ ሥራ ይክፈቱ")}</summary>
        <p>
          {t(
            "Create a sample passport and print its tag using test money.",
            "በሙከራ ገንዘብ የናሙና ፓስፖርት ይፍጠሩና መለያውን ያትሙ።",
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
      </details>
    </main>
  );
}
