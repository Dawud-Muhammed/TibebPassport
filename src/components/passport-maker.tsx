import { PassportStory } from "./passport-actions";
import { translator } from "@/lib/i18n";
import type { Locale } from "@/lib/i18n";
import type { Maker, BilingualText } from "@/lib/domain/types";

export function PassportMaker({
  maker,
  story,
  locale,
}: {
  maker: Maker;
  story: BilingualText;
  locale: Locale;
}) {
  const { t } = translator(locale);
  return (
    <section className="passport-section passport-maker">
      <div>
        <p className="passport-field">{t("Made by", "የሠራው")}</p>
        <h2>{maker.firstName[locale] ?? maker.firstName.en}</h2>
        <p>
          {t(
            `${maker.practiceYears} years of practice`,
            `${maker.practiceYears} ዓመት ልምድ`,
          )}
        </p>
      </div>
      <div>
        <PassportStory story={story} locale={locale} />
        <p className="passport-consent">
          {t("Shared with the maker’s consent", "በሙያተኛው ፈቃድ የተጋራ")}
        </p>
      </div>
    </section>
  );
}
