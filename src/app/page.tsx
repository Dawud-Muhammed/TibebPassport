import { DocumentImage } from "@/components/document-image";
import { sampleItem, sampleMaker } from "../../seed/demo";
import { TibebBand } from "@/components/tibeb-band";
import { Disclosure, LinkButton, SampleDataBadge } from "@/components/ui";
import { canonicalize, sha256Hex } from "@/lib/domain/canonical";
import { getServerEnv } from "@/lib/env";
import { honestClaims } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import "./home.css";

const scarfPath = "/shop/" + sampleItem.id;
const specimenBand = sha256Hex(canonicalize(sampleItem.story));
const headlines = { en: "Know who made it.", am: "ማን እንደሠራው ይወቁ።" };

export default async function Home() {
  const { t, locale } = await getT();
  const commission = getServerEnv().TIBEB_COMMISSION_BPS / 100;
  return (
    <main className="home-page">
      <section className="home-hero" aria-labelledby="home-headline">
        <div className="home-intro">
          <h1 id="home-headline" lang={locale}>
            {headlines[locale]}
          </h1>
          <p className="home-lead">
            {t(
              "A craft passport tells you who made a piece and which group of makers vouched for it. Start with the sample scarf. You can read its story without signing in.",
              "የእጅ ሥራ ፓስፖርት ዕቃውን ማን እንደሠራውና የትኛው የባለሙያዎች ማኅበር ለሥራው እንደመሰከረ ይነግርዎታል። ከናሙናው ሻርፕ ይጀምሩ። ታሪኩን ያለ መግቢያ መለያ ማንበብ ይችላሉ።",
            )}
          </p>
          <div className="home-actions">
            <LinkButton href={scarfPath}>
              {t("Explore the sample scarf", "የናሙናውን ሻርፕ ይመልከቱ")}
            </LinkButton>
            <LinkButton href="/scan" variant="secondary">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M4 12h16" />
              </svg>
              {t("Scan a tag", "መለያ ይቃኙ")}
            </LinkButton>
          </div>
          <a href="/coop" className="home-text-link">
            {t("Register a craft for your cooperative", "ለማኅበርዎ የእጅ ሥራ ይመዝግቡ")}{" "}
            <span aria-hidden="true">→</span>
          </a>
        </div>
        <figure className="home-specimen">
          <TibebBand seed={specimenBand} size="edge" />
          <div className="home-specimen-head">
            <span>{t("Craft passport", "የእጅ ሥራ ፓስፖርት")}</span>
            <SampleDataBadge locale={locale} />
          </div>
          <DocumentImage
            src={sampleItem.image}
            className="home-specimen-photo"
            alt={t(
              "A folded cotton netela with a madder and indigo woven border and hand-twisted fringe",
              "ቀይና ጥቁር ሰማያዊ ጥለት እና በእጅ የተጠመዘዘ ዘርፍ ያለው የታጠፈ የጥጥ ነጠላ",
            )}
            width={900}
            height={650}
            eager
          />
          <figcaption>
            <a href={scarfPath} className="home-specimen-title">
              {sampleItem.title[locale] ?? sampleItem.title.en}{" "}
              <span aria-hidden="true">↗</span>
            </a>
            <dl className="home-specimen-facts">
              <div>
                <dt>{t("Made by", "የሠራው")}</dt>
                <dd>
                  {sampleMaker.firstName[locale] ?? sampleMaker.firstName.en}
                </dd>
              </div>
              <div>
                <dt>{t("Region", "ክልል")}</dt>
                <dd>{sampleMaker.region[locale] ?? sampleMaker.region.en}</dd>
              </div>
            </dl>
          </figcaption>
        </figure>
      </section>

      <section className="home-how" aria-labelledby="home-how">
        <h2 id="home-how">{t("how")}</h2>
        <ol className="home-steps">
          <li>
            <h3>
              {t("The cooperative registers the scarf", "ማኅበሩ ሻርፑን ይመዘግባል")}
            </h3>
            <p>
              {t(
                "With the maker’s permission, their cooperative adds a photo and story, then prints a tag for the scarf.",
                "ማኅበሩ በሠሪው ፈቃድ ፎቶና ታሪክ ጨምሮ ለሻርፑ መለያ ያትማል።",
              )}
            </p>
            <div className="home-fragment home-register">
              <span>{t("Maker’s story", "የሠሪው ታሪክ")}</span>
              <a href={scarfPath + "#maker-story"}>
                {t("Read the sample story", "የናሙናውን ታሪክ ያንብቡ")}{" "}
                <span aria-hidden="true">→</span>
              </a>
            </div>
          </li>
          <li>
            <h3>{t("You scan the scarf’s tag", "የዕቃውን መለያ ይቃኛሉ")}</h3>
            <p>
              {t(
                "Point your phone camera at the tag. The passport shows who made the scarf and who vouched for the story.",
                "የስልክዎን ካሜራ ወደ መለያው ያነጣጥሩ። ፓስፖርቱ ሻርፑን ማን እንደሠራውና ለታሪኩ ማን እንደመሰከረ ያሳያል።",
              )}
            </p>
            <div className="home-fragment">
              <Disclosure
                title={t("What the passport checks", "ፓስፖርቱ የሚያጣራቸው")}
              >
                {t(
                  "It checks that the scarf was registered, the cooperative is known, the story is unchanged and the cooperative signed it.",
                  "ሻርፑ መመዝገቡን፣ ማኅበሩ መታወቁን፣ ታሪኩ አለመቀየሩንና ማኅበሩ መፈረሙን ያጣራል።",
                )}
              </Disclosure>
            </div>
          </li>
          <li>
            <h3>
              {t("The passport moves to the buyer", "ፓስፖርቱ ወደ ገዢው ይተላለፋል")}
            </h3>
            <p>
              {t(
                "Try a purchase with practice money. After payment, open the receipt to find the scarf in My Passports.",
                "በሙከራ ገንዘብ ግዢን ይሞክሩ። ከክፍያ በኋላ ደረሰኙን ከፍተው ሻርፑን «ፓስፖርቶቼ» ውስጥ ያግኙ።",
              )}
            </p>
            <dl className="home-fragment home-split">
              <div>
                <dt>{t("Cooperative receives", "ማኅበሩ የሚቀበለው")}</dt>
                <dd>{100 - commission}%</dd>
              </div>
              <div>
                <dt>{t("Tibeb commission", "የጥበብ ኮሚሽን")}</dt>
                <dd>{commission}%</dd>
              </div>
            </dl>
          </li>
        </ol>
        <a href="/demo" className="home-text-link">
          {t("Try it step by step", "ደረጃ በደረጃ ይሞክሩ")}{" "}
          <span aria-hidden="true">→</span>
        </a>
      </section>
      <section className="home-claim" aria-labelledby="home-claim">
        <h2 id="home-claim">{t("What a passport proves", "ፓስፖርቱ የሚያረጋግጠው")}</h2>
        <p>{honestClaims[locale]}</p>
      </section>
      <p className="home-model">
        {t(
          "Free for cooperatives. A small commission only when an item sells here.",
          "ለማኅበራት ነጻ ነው። ትንሽ ኮሚሽን የሚከፈለው ዕቃው እዚህ ሲሸጥ ብቻ ነው።",
        )}
      </p>
    </main>
  );
}
