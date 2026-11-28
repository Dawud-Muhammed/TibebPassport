import { translator, type Locale } from "@/lib/i18n";
import { TibebBand } from "./tibeb-band";
import "./failure-panel.css";

export function FailurePanel({
  locale,
  retry,
}: {
  locale: Locale;
  retry: () => void;
}) {
  const { t } = translator(locale);
  return (
    <main className="failure-panel" lang={locale}>
      <TibebBand seed="500" size="edge" />
      <p className="failure-number">Tibeb Passport / 500</p>
      <h1>{t("This page couldn’t open.", "ይህን ገጽ መክፈት አልተቻለም።")}</h1>
      <p>
        {t(
          "Try loading the page again. If it still won’t open, return home or scan the craft’s tag.",
          "ገጹን እንደገና ይጫኑ። አሁንም ካልተከፈተ ወደ መነሻ ይመለሱ ወይም የዕቃውን መለያ ይቃኙ።",
        )}
      </p>
      <div className="failure-actions">
        <button type="button" onClick={retry}>
          {t("Try again", "እንደገና ይሞክሩ")}
        </button>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- A full navigation recovers even if the root router failed. */}
        <a href="/">{t("Return home", "ወደ መነሻ ተመለስ")}</a>
        <a href="/scan">{t("Scan a tag", "መለያ ቃኝ")}</a>
      </div>
    </main>
  );
}
