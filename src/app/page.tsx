import { sampleItem, sampleMaker } from "../../seed/demo";
import { DocumentImage } from "@/components/document-image";
import { LinkButton, SampleDataBadge } from "@/components/ui";
import { getT } from "@/lib/i18n/server";
import { featuredEditorial } from "@/lib/community/editorial";
import "./home.css";

const scarfPath = "/shop/" + sampleItem.id;

export default async function Home() {
  const { t, locale } = await getT();
  const editorial = await featuredEditorial(locale);
  return (
    <main className="home-page">
      <section className="home-hero" aria-labelledby="home-headline">
        <div className="home-intro">
          <h1 id="home-headline">{t("Know who made it.", "ማን እንደሠራው ይወቁ።")}</h1>
          <p>
            {t(
              "Discover Ethiopian handmade crafts. Open a piece’s passport to meet its maker and see who vouched for their work.",
              "የኢትዮጵያን የእጅ ሥራዎች ያግኙ። ሠሪውንና ለሥራው ምስክርነት የሰጠውን ማኅበር ለማወቅ የዕቃውን ፓስፖርት ይክፈቱ።",
            )}
          </p>
          <div className="home-actions">
            <LinkButton href="/shop">
              {t("Explore the shop", "ገበያውን ይጎብኙ")}{" "}
              <span aria-hidden="true">↗</span>
            </LinkButton>
            <a className="home-scan" href="/scan">
              {t("Scan a tag", "መለያ ቃኝ")} <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
        <div className="home-art">
          <DocumentImage
            src="/demo/market-studio.webp"
            width={1240}
            height={827}
            eager
            alt={t(
              "A model weaving stall with a cotton netela unrolling past the loom",
              "በሽመና መሣሪያ አጠገብ የተዘረጋ ነጠላና የሽመና ሱቅ ሞዴል",
            )}
          />
        </div>
      </section>
      <section className="home-feature" aria-labelledby="home-scarf">
        <div className="sample-art">
          <DocumentImage
            src={sampleItem.image}
            width={900}
            height={650}
            alt={t(
              "The sample netela’s woven border and twisted fringe",
              "የናሙናው ነጠላ ጥለትና ዘርፍ",
            )}
          />
        </div>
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
          <LinkButton variant="secondary" href={scarfPath}>
            {t("Explore the sample scarf", "የናሙናውን ሻርፕ ይመልከቱ")}{" "}
            <span aria-hidden="true">→</span>
          </LinkButton>
        </div>
      </section>
      {editorial && (
        <section className="home-editorial">
          <h2>{editorial.title}</h2>
          <p>{editorial.summary}</p>
          <a href={"/stories#" + editorial.id}>
            {t("Read the story", "ታሪኩን ያንብቡ")} →
          </a>
        </section>
      )}
      <section className="home-maker">
        <div>
          <h2>{t("For makers", "ለባለሙያዎች")}</h2>
          <p>
            {t(
              "Share your craft through your cooperative.",
              "የእጅ ሥራዎን በማኅበርዎ በኩል ያቅርቡ።",
            )}
          </p>
        </div>
        <a href="/coop">
          {t("Register a craft for your cooperative", "ለማኅበርዎ የእጅ ሥራ ይመዝግቡ")}{" "}
          <span aria-hidden="true">→</span>
        </a>
      </section>
    </main>
  );
}
