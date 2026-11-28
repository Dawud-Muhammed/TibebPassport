"use client";

import { useState, type ComponentType } from "react";
import { translator, type Locale } from "@/lib/i18n";
import { DocumentImage } from "@/components/document-image";
import { chapters } from "./story";
import type { FilmPlayerProps } from "./player";
import "./film.css";

export function CraftFilm({ locale }: { locale: Locale }) {
  const { t } = translator(locale);
  const [Player, setPlayer] = useState<ComponentType<FilmPlayerProps> | null>(
    null,
  );
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [playOnOpen, setPlayOnOpen] = useState(false);

  async function open() {
    if (status === "loading") return;
    setStatus("loading");
    setPlayOnOpen(
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
    try {
      const { FilmPlayer } = await import("./player");
      setPlayer(() => FilmPlayer);
    } catch {
      setStatus("error");
    }
  }

  return (
    <section className="craft-film" aria-label={t("Craft film", "የእጅ ሥራ ፊልም")}>
      {Player ? (
        <Player locale={locale} playOnOpen={playOnOpen} />
      ) : (
        <div className="craft-film-poster">
          <DocumentImage
            className="craft-film-cover"
            src="/crafts/loom-cover.webp"
            width={1440}
            height={960}
            alt={t(
              "Detail of a wooden loom and cotton threads",
              "የእንጨት መሸመኛና የጥጥ ክሮች",
            )}
            eager
          />
          <div className="craft-film-poster-controls">
            <button
              type="button"
              disabled={status === "loading"}
              onClick={open}
            >
              <span aria-hidden="true">▶</span>
              {status === "loading"
                ? t("Opening…", "እየተከፈተ ነው…")
                : status === "error"
                  ? t("Try again", "ደግመው ይሞክሩ")
                  : t("Play film", "ፊልሙን አጫውት")}
            </button>
            <span>
              {t("12 seconds · Silent film", "12 ሰከንድ · ድምፅ አልባ ፊልም")}
            </span>
          </div>
        </div>
      )}
      {status === "error" && (
        <p role="alert">
          {t(
            "The film could not open. Read the transcript below or try again.",
            "ፊልሙ አልተከፈተም። ከታች ያለውን ጽሑፍ ያንብቡ ወይም ደግመው ይሞክሩ።",
          )}
        </p>
      )}
      <details className="craft-film-transcript">
        <summary>{t("Read the film transcript", "የፊልሙን ጽሑፍ ያንብቡ")}</summary>
        <ol>
          {chapters[locale].map((chapter) => (
            <li key={chapter.title}>
              <strong>{chapter.title}. </strong>
              {chapter.line}
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
