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
      "Meet the people behind Ethiopian crafts and see how their cooperatives stand behind their work.",
      "የኢትዮጵያ የእጅ ሥራ ሠሪዎችን ይወቁ። ማኅበሮቻቸው ለሥራቸው እንዴት እንደሚመሰክሩ ይመልከቱ።",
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
        <h2>{t("Who vouches for the maker?", "ለሠሪው ማን ይመሰክራል?")}</h2>
        <div>
          <p>
            {t(
              "A cooperative is a group of makers who work together. With the maker’s permission, the cooperative signs their story. The passport lets you read that story and check whether Tibeb recognizes the group that signed it.",
              "ማኅበር በአንድነት የሚሠሩ ባለሙያዎች ቡድን ነው። ማኅበሩ በሠሪው ፈቃድ ታሪኩን ይፈርማል። ፓስፖርቱ ታሪኩን ለማንበብና ጥበብ የፈረመውን ማኅበር ማረጋገጡን ለማየት ያስችልዎታል።",
            )}
          </p>
          <p className="info-claim">{honestClaims[locale]}</p>
        </div>
      </section>
      <section className="info-row">
        <h2>{t("About the sample scarf", "ስለ ናሙናው ሻርፕ")}</h2>
        <div>
          <SampleDataBadge locale={locale} />
          <p>
            {t(
              "The sample scarf, its maker and their cooperative are fictional. You can try a purchase with practice money. You receive a digital passport. No physical scarf is shipped.",
              "የናሙናው ሻርፕ፣ ሠሪውና ማኅበሩ ለምሳሌ የተዘጋጁ ናቸው። በሙከራ ገንዘብ ግዢን መሞከር ይችላሉ። ዲጂታል ፓስፖርት ይቀበላሉ። ሻርፕ ወደ ቤትዎ አይላክም።",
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
      <LinkButton href="/demo">
        {t("Try it step by step", "ደረጃ በደረጃ ይሞክሩ")}
      </LinkButton>
    </main>
  );
}
