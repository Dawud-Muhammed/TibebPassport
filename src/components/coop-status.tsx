import type { ConsoleStatus } from "@/lib/domain/console";
import { translator, type Locale } from "@/lib/i18n";
import { StatusPill } from "./ui";

export function CoopStatus({
  status,
  locale,
}: {
  status: ConsoleStatus;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const labels: Record<ConsoleStatus, string> = {
    draft: t("Draft", "ረቂቅ"),
    recorded: t("On Solana", "በሶላና ላይ"),
    listed: t("Listed", "ለሽያጭ ቀርቧል"),
    sold: t("Sold", "ተሽጧል"),
    transferred: t("Held elsewhere", "ሌላ ባለቤት ይዞታል"),
    unknown: t("Status unavailable", "ሁኔታው አልታወቀም"),
  };
  return (
    <StatusPill
      tone={
        status === "unknown"
          ? "warning"
          : status === "listed" || status === "recorded"
            ? "success"
            : "neutral"
      }
    >
      {labels[status]}
    </StatusPill>
  );
}
export function DemoBanner({ locale }: { locale: Locale }) {
  const { t } = translator(locale);
  return (
    <p className="coop-demo">
      <strong>{t("Demo mode", "የማሳያ ሁኔታ")}</strong> ·{" "}
      {t("Registrations use Devnet test SOL.", "ምዝገባዎች የዴቭኔት የሙከራ ሶል ይጠቀማሉ።")}
    </p>
  );
}
