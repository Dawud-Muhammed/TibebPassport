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
        <h1>{t("Register a craft", "የእጅ ሥራ ይመዝግቡ")}</h1>
        <p>
          {t(
            "This site can display the published catalog. The cooperative needs a writable store to save a new registration.",
            "ይህ ገጽ የታተመውን ካታሎግ ያሳያል። ማኅበሩ አዲስ ምዝገባ ለማስቀመጥ መጻፍ የሚቻልበት ማከማቻ ያስፈልገዋል።",
          )}
        </p>
        <div>
          <LinkButton href="/demo">
            {t("Open the scarf walkthrough", "የሻርፑን መምሪያ ይክፈቱ")}
          </LinkButton>
        </div>
      </main>
    );
  }
  const makers = await getStore().list("makers");
  return (
    <main className="registration-page">
      <SampleDataBadge locale={locale} />
      <h1>{t("Register a craft", "የእጅ ሥራ ይመዝግቡ")}</h1>
      <Wizard makers={makers} fallback={sampleMaker} />
    </main>
  );
}
