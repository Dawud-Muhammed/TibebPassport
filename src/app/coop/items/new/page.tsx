import { sampleMaker } from "../../../../../seed/demo";
import { requireConsolePage } from "@/lib/domain/console";
import { getStore } from "@/lib/store";
import { getT } from "@/lib/i18n/server";
import { SampleDataBadge } from "@/components/ui";
import { Wizard } from "./wizard";
import "../../../p/[address]/passport.css";
import "./wizard.css";

export default async function RegisterPage() {
  await requireConsolePage();
  const { locale, t } = await getT();
  const makers = await getStore().list("makers");
  return (
    <main className="registration-page">
      <SampleDataBadge locale={locale} />
      <h1>{t("Register a craft", "የእጅ ሥራ ይመዝግቡ")}</h1>
      <Wizard makers={makers} fallback={sampleMaker} />
    </main>
  );
}
