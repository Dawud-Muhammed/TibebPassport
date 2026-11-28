import { community } from "@/lib/community/state";
import { getT } from "@/lib/i18n/server";
import { sampleItem, sampleMaker } from "../../../seed/demo";
import { SampleDataBadge } from "@/components/ui";
import "@/app/shop/gallery.css";
export default async function Stories() {
  const { t, locale } = await getT();
  const content = await community().catch(() => null);
  return (
    <main className="community-page">
      <h1>{t("Stories", "ታሪኮች")}</h1>
      {content === null && (
        <p role="status">
          {t("Some stories could not be loaded.", "አንዳንድ ታሪኮች ሊጫኑ አልቻሉም።")}
        </p>
      )}
      {content?.stories
        .filter((x) => x.published)
        .map((s) => (
          <article className="community-block" id={s.id} key={s.id}>
            <h2>{s[locale].title}</h2>
            <strong>{s[locale].summary}</strong>
            {s[locale].body.split(/\n\s*\n/).map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </article>
        ))}
      <article className="community-block">
        <SampleDataBadge locale={locale} />
        <h2>{sampleItem.title[locale] ?? sampleItem.title.en}</h2>
        <p>{sampleItem.story[locale] ?? sampleItem.story.en}</p>
        <a href={"/makers/" + sampleMaker.id}>
          {t("Meet", "የሠሪው መገለጫ")}{" "}
          {sampleMaker.firstName[locale] ?? sampleMaker.firstName.en} →
        </a>
      </article>
    </main>
  );
}
