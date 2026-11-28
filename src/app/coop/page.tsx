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
        {open && <DemoBanner locale={locale} />}
        <h1>{t("Cooperative Console", "የማኅበሩ ገጽ")}</h1>
        <p>
          {t(
            "Register a craft, vouch for its maker and print a tag for the finished piece.",
            "የእጅ ሥራን ይመዝግቡ፣ ለባለሙያው ምስክርነት ይስጡ፣ ለተጠናቀቀው ሥራም መለያ ያትሙ።",
          )}
        </p>
        {allowed ? (
          <LinkButton href="/coop/items">
            {t("Open dashboard", "የሥራ ገጹን ክፈት")}
          </LinkButton>
        ) : (
          <CoopGate locale={locale} />
        )}
      </div>
    </main>
  );
}
