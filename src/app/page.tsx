import { sampleItem, sampleMaker } from "../../seed/demo";
import { DocumentImage } from "@/components/document-image";
import { LinkButton, SampleDataBadge } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { featuredEditorial } from "@/lib/community/editorial";
import { CraftShelf } from "./craft-shelf";
import { CraftExhibit } from "@/components/craft-exhibit";
import { CoverMotion } from "./cover-motion";
import "./home.css";

export default async function Home() {
  const { t, locale } = await getT();
  const editorial = await featuredEditorial(locale);
  return (
    <main className="home-page">
      <CoverMotion>
        <div className="home-art" aria-hidden="true">
          <picture className="cover-photograph">
            <source
              media="(max-width: 42rem)"
              srcSet="/crafts/loom-small.webp"
            />
            <DocumentImage
              src="/crafts/loom-cover.webp"
              alt=""
              width={1440}
              height={960}
              eager
            />
          </picture>
        </div>
        <div className="cover-content">
          <h1 id="home-headline" className="cover-title">
            <span>{t("The craft of", "የኢትዮጵያ")}</span>{" "}
            <span>{t("Ethiopia.", "የእጅ ሥራ።")}</span>
          </h1>
          <p>
            {t(
              "Meet the makers behind the weave. Follow each piece from the workshop to its passport.",
              "ከሸማኔዎቹ ጋር ይተዋወቁ። እያንዳንዱን ዕቃ ከአውደ ሥራው እስከ ፓስፖርቱ ይከታተሉ።",
            )}
          </p>
          <div className="home-actions">
            <LinkButton href="/shop">
              {t("Explore the shop", "ገበያውን ይጎብኙ")}{" "}
              <span aria-hidden="true">↗</span>
            </LinkButton>
            <LinkButton variant="secondary" href="/film">
              <span aria-hidden="true" className="play-glyph" />
              {t("Watch the film", "ፊልሙን ይመልከቱ")}
            </LinkButton>
          </div>
        </div>
      </CoverMotion>
      <nav
        className="studio-shortcuts"
        aria-label={t("Explore Tibeb", "ጥበብን ይመልከቱ")}
      >
        <a href="/scan">
          {t("scan")} <span aria-hidden="true">↗</span>
        </a>
        <a href="#pottery">
          {t("Explore in 3D", "በ3D ይመልከቱ")} <span aria-hidden="true">↓</span>
        </a>
        <a href="/demo">
          {t("Try a passport", "ፓስፖርት ይሞክሩ")} <span aria-hidden="true">↗</span>
        </a>
      </nav>
      <CraftShelf locale={locale} />
      <CraftExhibit locale={locale} />
      <section className="home-feature" aria-labelledby="home-scarf">
        <div className="home-feature-copy">
          <SampleDataBadge locale={locale} />
          <h2 id="home-scarf">
            {sampleItem.title[locale] ?? sampleItem.title.en}
          </h2>
          <p>
            {t("Made by", "የሠራው")}{" "}
            <strong>
              {sampleMaker.firstName[locale] ?? sampleMaker.firstName.en}
            </strong>{" "}
            · {sampleMaker.region[locale] ?? sampleMaker.region.en}
          </p>
          <LinkButton variant="secondary" href={"/shop/" + sampleItem.id}>
            {t("Explore the sample scarf", "የናሙናውን ሻርፕ ይመልከቱ")}{" "}
            <span aria-hidden="true">↗</span>
          </LinkButton>
        </div>
        <div className="home-sample-art">
          <DocumentImage
            src={sampleItem.image}
            width={900}
            height={650}
            alt={t(
              "Woven border of the sample netela scarf",
              "የናሙናው ነጠላ የተሸመነ ጥለት",
            )}
          />
        </div>
      </section>
      {editorial && (
        <section className="home-editorial">
          <h2>{editorial.title}</h2>
          <div>
            <p>{editorial.summary}</p>
            <a className="home-text-link" href={"/stories#" + editorial.id}>
              {t("Read the story", "ታሪኩን ያንብቡ")}{" "}
              <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>
      )}
      <section className="home-maker">
        <h2>{t("For makers", "ለባለሙያዎች")}</h2>
        <div>
          <p>
            {t(
              "Share your craft through your cooperative.",
              "የእጅ ሥራዎን በማኅበርዎ በኩል ያቅርቡ።",
            )}
          </p>
          <a className="home-text-link" href="/coop">
            {t("Register a craft for your cooperative", "ለማኅበርዎ የእጅ ሥራ ይመዝግቡ")}{" "}
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>
    </main>
  );
}
