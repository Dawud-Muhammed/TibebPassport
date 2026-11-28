import { getT } from "@/lib/i18n/server";
import { LinkButton } from "@/components/ui";
import { sampleItemId } from "../../../seed/demo";
import { Scanner } from "./scanner";
import "./scan.css";

export async function generateMetadata() {
  const { t } = await getT();
  return {
    title: t("Scan a craft tag · Tibeb Passport", "የዕቃ መለያ ይቃኙ · ጥበብ ፓስፖርት"),
  };
}

export default async function ScanPage() {
  const { t } = await getT();
  return (
    <main className="scan-page">
      <h1>{t("Scan a craft tag", "የዕቃ መለያ ይቃኙ።")}</h1>
      <p className="scan-lead">
        {t(
          "Choose Start camera, then point it at the square code on the tag. The maker’s passport will open.",
          "«ካሜራውን ክፈት» ይጫኑ፣ ከዚያ ካሜራዎን በመለያው ላይ ወዳለው ካሬ ኮድ ያነጣጥሩ። የሠሪው ፓስፖርት ይከፈታል።",
        )}
      </p>
      <Scanner />
      <LinkButton href={"/shop/" + sampleItemId} variant="quiet">
        {t("No tag? Try the sample scarf", "መለያ የለዎትም? የናሙናውን ሻርፕ ይመልከቱ")}
      </LinkButton>
    </main>
  );
}
