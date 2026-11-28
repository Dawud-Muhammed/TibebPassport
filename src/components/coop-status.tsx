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
    recorded: t("Passport ready", "ፓስፖርቱ ዝግጁ ነው"),
    listed: t("In the shop", "በሱቁ ቀርቧል"),
    sold: t("Sold", "ተሽጧል"),
    transferred: t("Has a new owner", "አዲስ ባለቤት አለው"),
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
      <strong>{t("Practice cooperative", "የሙከራ ማኅበር")}</strong>{" "}
      {t(
        "Anyone can try this with sample details and free test money. No sign-in needed.",
        "ማንኛውም ሰው በናሙና መረጃና በነጻ የሙከራ ገንዘብ ሊሞክር ይችላል። መግባት አያስፈልግም።",
      )}
    </p>
  );
}
