import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import "@/app/shop/gallery.css";
export default async function Privacy() {
  const { t } = await getT();
  return (
    <main className="community-page">
      <h1>{t("Privacy", "ግላዊነት")}</h1>
      <section className="community-block">
        <h2>{t("What visitors can see", "ለጎብኚዎች የሚታየው")}</h2>
        <p>
          {t(
            "A craft page can show the maker’s first name, region, skills, photo and story with their permission. Passports carry a public record of the craft and its ownership. Anyone who has the link can share it.",
            "የሠሪው የመጀመሪያ ስም፣ ክልል፣ ሙያ፣ ፎቶና ታሪክ በፈቃዳቸው ይታያል። የዕቃው ፓስፖርትና የባለቤትነት መዝገብ ይፋዊ ነው። አገናኙን ማጋራት ይቻላል።",
          )}
        </p>
      </section>
      <section className="community-block">
        <h2>{t("Accounts and orders", "መለያዎችና ትዕዛዞች")}</h2>
        <p>
          {t(
            "We use your phone number or email to sign you in. Twilio Verify delivers sign-in codes when enabled. Delivery details go with your order so the cooperative can fulfil it. The test checkout sends payment details to Chapa. Enter test details during the trial.",
            "ለመግቢያ የስልክ ቁጥርዎን ወይም ኢሜልዎን እንጠቀማለን። ሲነቃ Twilio Verify የመግቢያ ኮድ ይልካል። ማኅበሩ ዕቃውን እንዲያደርስ የማድረሻ ዝርዝሮች ከትዕዛዙ ጋር ይቀመጣሉ። የሙከራ ክፍያው መረጃ ወደ ቻፓ ይልካል። ለሙከራ የሙከራ መረጃ ይጠቀሙ።",
          )}
        </p>
      </section>
      <section className="community-block">
        <h2>{t("Updating or removing information", "መረጃን ማዘመን ወይም ማስወገድ")}</h2>
        <p>
          {t(
            "You can remove a saved address from your account. To request removal of a maker’s story or photo, open the passport and choose Report this passport. A reviewer can remove the listing and withdraw the hosted story. Public blockchain records and copies already downloaded can remain accessible.",
            "የተቀመጠ አድራሻን ከመለያዎ ማስወገድ ይችላሉ። የሠሪውን ታሪክ ወይም ፎቶ ለማስወገድ ፓስፖርቱን ከፍተው ሪፖርት ያድርጉ። ገምጋሚው ዕቃውንና ታሪኩን ከድረ ገጹ ማንሳት ይችላል። ይፋ የሆኑ መዝገቦችና አስቀድመው የወረዱ ቅጂዎች ሊቆዩ ይችላሉ።",
          )}
        </p>
        <Link prefetch={false} href="/account">{t("My account", "መለያዬ")}</Link>
      </section>
    </main>
  );
}
