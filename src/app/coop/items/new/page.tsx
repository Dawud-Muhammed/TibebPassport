import { sampleMaker } from "../../../../../seed/demo";
import { requireConsolePage } from "@/lib/domain/console";
import { getStore, getStoreDriver } from "@/lib/store";
import { getT } from "@/lib/i18n/server";
import { LinkButton, SampleDataBadge } from "@/components/ui";
import { Wizard } from "./wizard";
import "../../../p/[address]/passport.css";
import "./wizard.css";

export default async function RegisterPage() {
  await requireConsolePage();
  const { locale, t } = await getT();
  if (getStoreDriver() === "snapshot") {
    return (
      <main className="registration-page stack">
        <h1>{t("Create a passport", "ፓስፖርት ይፍጠሩ")}</h1>
        <p>
          {t(
            "New passports can’t be saved here right now. You can still browse the crafts in the shop.",
            "አሁን አዲስ ፓስፖርት እዚህ ማስቀመጥ አይቻልም። በሱቁ ያሉትን ሥራዎች መመልከት ይችላሉ።",
          )}
        </p>
        <div>
          <LinkButton href="/shop">
            {t("Browse the shop", "ሱቁን ይጎብኙ")}
          </LinkButton>
        </div>
      </main>
    );
  }
  const makers = (await getStore().list("makers")).filter(
    (maker) => maker.sampleData,
  );
  return (
    <main className="registration-page">
      <SampleDataBadge locale={locale} />
      <h1>{t("Create a passport", "ፓስፖርት ይፍጠሩ")}</h1>
      <Wizard makers={makers} fallback={sampleMaker} />
    </main>
  );
}
