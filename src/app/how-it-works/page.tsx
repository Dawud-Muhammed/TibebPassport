import { LinkButton, SampleDataBadge } from "@/components/ui";
import { honestClaims } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import "../information.css";

export async function generateMetadata() {
  const { t } = await getT();
  return {
    title: t("How it works · Tibeb Passport", "አሠራሩ · ጥበብ ፓስፖርት"),
    description: t(
      "See how to scan a craft tag, read the maker’s story and find your passport after a purchase.",
      "የዕቃውን መለያ እንዴት እንደሚቃኙ፣ የሠሪውን ታሪክ እንደሚያነቡና ከግዢ በኋላ ፓስፖርትዎን እንደሚያገኙ ይመልከቱ።",
    ),
    alternates: { canonical: "/how-it-works" },
  };
}

export default async function HowItWorksPage() {
  const { t, locale } = await getT();
  return (
    <main className="info-page">
      <header className="info-lead">
        <h1>{t("How it works", "አሠራሩ")}</h1>
        <p>
          {t(
            "Every passport tells a craft’s story. You can open one from a tag or from the shop.",
            "እያንዳንዱ ፓስፖርት የአንድ የእጅ ሥራ ታሪክ ይነግራል። ከዕቃው መለያ ወይም ከገበያው ሊከፍቱት ይችላሉ።",
          )}
        </p>
      </header>
      <ol className="info-journey">
        <li>
          <h2>{t("The maker shares their story", "ሠሪው ታሪኩን ያካፍላል")}</h2>
          <p>
            {t(
              "With the maker’s permission, the cooperative adds their name, photo of the craft and story. It signs the story and prints a tag that opens the passport.",
              "ማኅበሩ በሠሪው ፈቃድ ስሙን፣ የዕቃውን ፎቶና ታሪኩን ይጨምራል። ታሪኩን ፈርሞ ፓስፖርቱን የሚከፍት መለያ ያትማል።",
            )}
          </p>
        </li>
        <li>
          <h2>{t("You check the story", "ታሪኩን ያጣሩ")}</h2>
          <p>
            {t(
              "Point your phone camera at the tag. The passport checks that the craft was registered, Tibeb recognizes the cooperative, the story is unchanged and the cooperative signed it.",
              "የስልክዎን ካሜራ ወደ መለያው ያነጣጥሩ። ፓስፖርቱ ዕቃው መመዝገቡን፣ ጥበብ ማኅበሩን ማረጋገጡን፣ ታሪኩ አለመቀየሩንና ማኅበሩ መፈረሙን ያጣራል።",
            )}
          </p>
          <p className="info-claim">{honestClaims[locale]}</p>
        </li>
        <li>
          <h2>{t("You receive the passport", "ፓስፖርቱን ይቀበላሉ")}</h2>
          <p>
            {t(
              "Choose an available scarf in the shop. Before you pay, you can see how much goes to the cooperative and how much goes to Tibeb. After payment, open My Passports from your receipt.",
              "በገበያው ለሽያጭ የቀረበ ሻርፕ ይምረጡ። ከመክፈልዎ በፊት ማኅበሩና ጥበብ የሚቀበሉትን ድርሻ ማየት ይችላሉ። ከክፍያ በኋላ በደረሰኝዎ ላይ «ፓስፖርቶቼ» የሚለውን ይክፈቱ።",
            )}
          </p>
        </li>
      </ol>
      <section className="info-sample">
        <div className="actions">
          <SampleDataBadge locale={locale} />
        </div>
        <p>
          {t(
            "Try the sample scarf with a fictional maker and cooperative. Purchases use practice money.",
            "ለምሳሌ የተዘጋጁ ሠሪና ማኅበር ያሉትን የናሙና ሻርፕ ይመልከቱ። ግዢው የሙከራ ገንዘብ ይጠቀማል።",
          )}
        </p>
        <div className="actions">
          <LinkButton href="/demo">
            {t("Try the sample scarf", "የናሙናውን ሻርፕ ይሞክሩ")}
          </LinkButton>
          <LinkButton href="/scan" variant="secondary">
            {t("Scan a tag", "መለያ ቃኝ")}
          </LinkButton>
        </div>
      </section>
    </main>
  );
}
