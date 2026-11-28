import { sampleItem, sampleMaker } from "../../seed/demo";
import { DocumentImage } from "@/components/document-image";
import { LinkButton, SampleDataBadge } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { featuredEditorial } from "@/lib/community/editorial";
import { CraftShelf } from "./craft-shelf";
import "./home.css";

export default async function Home() {
  const { t, locale } = await getT();
  const editorial = await featuredEditorial(locale);
  return (
    <main className="home-page">
      <section className="home-hero" aria-labelledby="home-headline">
        <div className="home-stage">
          <h1 id="home-headline">
            <span>{t("Made by", "በእጅ")}</span>{" "}
            <span>{t("hand.", "የተሠራ።")}</span>
          </h1>
          <div className="home-art" aria-hidden="true">
            <DocumentImage
              src="/crafts/basket.webp"
              width={570}
              height={593}
              alt=""
              eager
            />
          </div>
        </div>
        <div className="home-intro">
          <p>
            {t(
              "Explore Ethiopian craft and meet the makers behind each piece.",
              "የኢትዮጵያን የእጅ ሥራዎች ይመልከቱ፤ እያንዳንዱን ዕቃ ከሠሩት ባለሙያዎች ጋር ይተዋወቁ።",
            )}
          </p>
          <div className="home-actions">
            <LinkButton href="/shop">
              {t("Explore the shop", "ገበያውን ይጎብኙ")}{" "}
              <span aria-hidden="true">↗</span>
            </LinkButton>
            <a className="home-text-link" href="/scan">
              {t("scan")}
            </a>
          </div>
        </div>
      </section>
      <CraftShelf locale={locale} />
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
