import { TibebBand } from "@/components/tibeb-band";
import { LinkButton, SampleDataBadge } from "@/components/ui";
import { honestClaims } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { getServerEnv } from "@/lib/env";
import "../information.css";

export async function generateMetadata() {
  const { t } = await getT();
  return {
    title: t("About Tibeb Passport", "ስለ ጥበብ ፓስፖርት"),
    description: t(
      "Why Ethiopian crafts have a maker passport, who vouches for the story and what the sample demonstrates.",
      "የኢትዮጵያ የእጅ ሥራዎች የሠሪ ፓስፖርት ለምን እንደሚፈልጉ፣ ለታሪኩ ማን እንደሚመሰክርና ናሙናው ምን እንደሚያሳይ ይወቁ።",
    ),
    alternates: { canonical: "/about" },
  };
}

export default async function AboutPage() {
  const { t, locale } = await getT();
  const commission =
    (getServerEnv().TIBEB_COMMISSION_BPS / 100).toLocaleString(locale) + "%";
  return (
    <main className="info-page">
      <header className="info-intro">
        <div>
          <h1>{t("About Tibeb Passport", "ስለ ጥበብ ፓስፖርት")}</h1>
          <p>
            {t(
              "At a market stall you can ask who made a scarf. Online, the answer often ends with the seller’s name.",
              "በገበያ ሻርፕ ሲገዙ ማን እንደሠራው መጠየቅ ይችላሉ። በመስመር ላይ ግን ብዙውን ጊዜ የሚያገኙት መልስ የሻጩን ስም ብቻ ነው።",
            )}
          </p>
        </div>
        <div className="info-wordmark">
          <TibebBand seed="16140fd69a1f" size="edge" />
          <strong lang="am">ጥበብ</strong>
          <span>
            {t("Tibeb means craft and wisdom.", "ጥበብ የእጅ ሙያንና ዕውቀትን ያመለክታል።")}
          </span>
          <TibebBand seed="16140fd69a1f" size="edge" />
        </div>
      </header>
      <section className="info-row">
        <h2>{t("Whose word is on record?", "በመዝገቡ የማን ምስክርነት አለ?")}</h2>
        <div>
          <p>
            {t(
              "Tibeb Passport responds to a question from the Ethiopian Tourist Trading Enterprise about sharing artisans’ stories with buyers anywhere. A cooperative signs the maker’s story with consent. Tibeb keeps the registry of verified cooperatives. A buyer can see the signature and the current passport holder.",
              "ጥበብ ፓስፖርት የእጅ ሥራ ባለሙያዎችን ታሪክ በየትኛውም ቦታ ለሚገኙ ገዢዎች ስለማድረስ የኢትዮጵያ ቱሪስት ንግድ ድርጅት ላነሳው ጥያቄ ምላሽ ነው። ማኅበሩ በሠሪው ፈቃድ ታሪኩን ይፈርማል። ጥበብ የተረጋገጡ ማኅበራትን መዝገብ ይይዛል። ገዢው ፊርማውንና የአሁኑን የፓስፖርት ባለቤት ማየት ይችላል።",
            )}
          </p>
          <p className="info-claim">{honestClaims[locale]}</p>
        </div>
      </section>
      <section className="info-row">
        <h2>{t("Inside the demo", "ስለ ሙከራው")}</h2>
        <div>
          <SampleDataBadge locale={locale} />
          <p>
            {t(
              "The scarf, maker, cooperative and story are fictional examples. Devnet SOL is test money. A shop purchase pays the cooperative and transfers the digital passport in the same transaction.",
              "ሻርፑ፣ ሠሪው፣ ማኅበሩና ታሪኩ ለምሳሌ የተፈጠሩ ናቸው። የDevnet SOL የሙከራ ገንዘብ ነው። ግዢ ሲፈጸም ለማኅበሩ ክፍያ መላክና ዲጂታል ፓስፖርቱን ማስተላለፍ በአንድ ግብይት ይከናወናሉ።",
            )}
          </p>
          <p>
            {t(
              `Cooperatives list for free. Tibeb receives a ${commission} commission only when an item sells through the app.`,
              `ማኅበራት ዕቃዎቻቸውን በነፃ ያቀርባሉ። ጥበብ የ${commission} ኮሚሽን የሚቀበለው ዕቃው በመተግበሪያው ሲሸጥ ብቻ ነው።`,
            )}
          </p>
        </div>
      </section>
      <section className="info-row">
        <h2>{t("Future work", "የወደፊት ዕቅድ")}</h2>
        <ul className="info-roadmap">
          <li>
            {t(
              "Trial tamper-evident physical tags that show when someone removes or opens them.",
              "ከዕቃው ላይ ሲነሱ ወይም ሲከፈቱ ምልክት የሚያሳዩ መለያዎችን መሞከር።",
            )}
          </li>
          <li>
            {t(
              "Add mobile money payments for buyers.",
              "ለገዢዎች የሞባይል ገንዘብ ክፍያን ማከል።",
            )}
          </li>
          <li>
            {t(
              "Visit cooperatives in the field and verify them before adding them to the registry.",
              "ማኅበራትን ወደ መዝገቡ ከማስገባት በፊት በሥራ ቦታቸው በመጎብኘት ማረጋገጥ።",
            )}
          </li>
        </ul>
      </section>
      <LinkButton href="/demo">
        {t("Explore the sample scarf", "የናሙናውን ሻርፕ ይመልከቱ")}
      </LinkButton>
    </main>
  );
}
