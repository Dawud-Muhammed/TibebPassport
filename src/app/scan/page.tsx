import { getT } from "@/lib/i18n/server";
import { Scanner } from "./scanner";
import "./scan.css";

export async function generateMetadata() {
  const { t } = await getT();
  return {
    title: t("Scan a hang tag · Tibeb Passport", "የዕቃ መለያ ይቃኙ · ጥበብ ፓስፖርት"),
  };
}

export default async function ScanPage() {
  const { t } = await getT();
  return (
    <main className="scan-page">
      <h1>{t("Scan a hang tag.", "የዕቃ መለያ ይቃኙ።")}</h1>
      <p className="scan-lead">
        {t(
          "Point your camera at the QR code on the craft’s tag to open its passport.",
          "ፓስፖርቱን ለመክፈት ካሜራዎን በዕቃው መለያ ላይ ወዳለው የQR ኮድ ያነጣጥሩ።",
        )}
      </p>
      <Scanner />
    </main>
  );
}
