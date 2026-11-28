import type { Metadata } from "next";
import { getT } from "@/lib/i18n/server";
import { CraftFilm } from "@/components/craft-film";
import "./film.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    title: t(
      "From loom to passport · Tibeb Passport",
      "ከሽመና እስከ ፓስፖርት · ጥበብ ፓስፖርት",
    ),
  };
}

export default async function FilmPage() {
  const { t, locale } = await getT();
  return (
    <main className="studio-film">
      <header>
        <h1>{t("From loom to passport", "ከሽመና እስከ ፓስፖርት")}</h1>
        <p>
          {t(
            "Follow a scarf through the workshop, its tag and the record you can check for yourself.",
            "ሻርፑን ከአውደ ሥራው ወደ መለያውና እርስዎ ወደሚያረጋግጡት መዝገብ ይከተሉ።",
          )}
        </p>
      </header>
      <CraftFilm locale={locale} />
      <a className="tp-button tp-secondary" href="/demo">
        {t("Try a passport", "ፓስፖርት ይሞክሩ")} <span aria-hidden="true">↗</span>
      </a>
    </main>
  );
}
