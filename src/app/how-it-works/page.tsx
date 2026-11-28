import { LinkButton, NetworkBadge, SampleDataBadge } from "@/components/ui";
import { honestClaims } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import "../information.css";

export async function generateMetadata() {
  const { t } = await getT();
  return {
    title: t("How it works · Tibeb Passport", "አሠራሩ · ጥበብ ፓስፖርት"),
    description: t(
      "Follow a craft passport from cooperative registration and QR verification to payment and delivery in the buyer’s wallet.",
      "የእጅ ሥራ ፓስፖርትን ከማኅበር ምዝገባና QR ማረጋገጫ እስከ ክፍያና ለገዢው ቦርሳ ማድረስ ድረስ ይከተሉ።",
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
            "Follow a scarf from the cooperative’s worktable to the buyer’s wallet.",
            "ሻርፑን ከማኅበሩ የሥራ ጠረጴዛ እስከ ገዢው ቦርሳ ድረስ ይከተሉ።",
          )}
        </p>
      </header>
      <ol className="info-journey">
        <li>
          <h2>{t("The cooperative signs", "ማኅበሩ ይፈርማል")}</h2>
          <p>
            {t(
              "With the maker’s consent, the cooperative records the craft and signs its story. A printed hang tag carries a QR code that links to the public passport.",
              "በሠሪው ፈቃድ ማኅበሩ የእጅ ሥራውን ይመዘግባል፣ ታሪኩንም ይፈርማል። የታተመው መለያ ወደ ይፋዊ ፓስፖርቱ የሚያገናኝ የQR ኮድ ይይዛል።",
            )}
          </p>
        </li>
        <li>
          <h2>{t("Anyone can scan", "ማንኛውም ሰው መቃኘት ይችላል")}</h2>
          <p>
            {t(
              "Scan the tag or enter its address. The passport checks that the record exists on Solana, the issuer is a verified cooperative, the story matches the original, and the cooperative signed it.",
              "መለያውን ይቃኙ ወይም አድራሻውን ያስገቡ። ፓስፖርቱ ምዝገባው በSolana መኖሩን፣ ሰጪው የተረጋገጠ ማኅበር መሆኑን፣ ታሪኩ ከመጀመሪያው ጋር መመሳሰሉንና ማኅበሩ መፈረሙን ይፈትሻል።",
            )}
          </p>
          <p className="info-claim">{honestClaims[locale]}</p>
        </li>
        <li>
          <h2>{t("The buyer receives the passport", "ገዢው ፓስፖርቱን ይቀበላል")}</h2>
          <p>
            {t(
              "While the cooperative owns a listed scarf, a buyer can review the price and commission. One confirmed payment sends the cooperative’s share, pays Tibeb and moves the passport to the buyer. The new holder can find it in My Passports.",
              "ለሽያጭ የቀረበው ሻርፕ በማኅበሩ ባለቤትነት ላይ እያለ ገዢው ዋጋውንና ኮሚሽኑን ማየት ይችላል። በአንድ የተረጋገጠ ግብይት የማኅበሩ ድርሻና የጥበብ ክፍያ ይላካሉ፣ ፓስፖርቱም ወደ ገዢው ይዛወራል። አዲሱ ባለቤት ፓስፖርቱን «ፓስፖርቶቼ» ውስጥ ያገኘዋል።",
            )}
          </p>
        </li>
      </ol>
      <section className="info-sample">
        <div className="actions">
          <SampleDataBadge locale={locale} />
          <NetworkBadge locale={locale} />
        </div>
        <p>
          {t(
            "The demo uses a fictional cooperative, maker and scarf story. You can inspect their sample passport or make a purchase with Devnet test money.",
            "ሙከራው ለምሳሌ የተዘጋጁ ማኅበር፣ ሠሪና የሻርፕ ታሪክ ይጠቀማል። የናሙና ፓስፖርቱን ማየት ወይም በDevnet የሙከራ ገንዘብ መግዛት ይችላሉ።",
          )}
        </p>
        <div className="actions">
          <LinkButton href="/scan">{t("Scan a tag", "መለያ ቃኝ")}</LinkButton>
          <LinkButton href="/demo" variant="secondary">
            {t("Open the walkthrough", "መምሪያውን ክፈት")}
          </LinkButton>
        </div>
      </section>
    </main>
  );
}
