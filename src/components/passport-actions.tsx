"use client";
import { useState } from "react";
import { Button } from "./ui";
import type { BilingualText } from "@/lib/domain/types";
import { translator, type Locale } from "@/lib/i18n";

export function PassportStory({
  story,
  locale,
}: {
  story: BilingualText;
  locale: Locale;
}) {
  const [language, setLanguage] = useState<Locale>(
    locale === "am" && story.am ? "am" : "en",
  );
  const { t } = translator(locale);
  return (
    <div className="passport-story">
      {story.am && (
        <div
          className="passport-language"
          role="group"
          aria-label={t("Story language", "የታሪኩ ቋንቋ")}
        >
          <button
            type="button"
            lang="en"
            aria-pressed={language === "en"}
            onClick={() => setLanguage("en")}
          >
            English
          </button>
          <button
            type="button"
            lang="am"
            aria-pressed={language === "am"}
            onClick={() => setLanguage("am")}
          >
            አማርኛ
          </button>
        </div>
      )}
      <p lang={language}>{story[language] ?? story.en}</p>
    </div>
  );
}

export function PassportShare({
  url,
  title,
  locale,
}: {
  url: string;
  title: string;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setNotice(t("Link copied.", "አገናኙ ተቀድቷል።"));
    } catch {
      setManual(true);
      setNotice(t("Select this link to copy it.", "ለመቅዳት ይህን አገናኝ ይምረጡ።"));
    }
  }
  async function share() {
    if (!navigator.share) {
      await copy();
      return;
    }
    try {
      await navigator.share({ title, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        await copy();
    }
  }
  return (
    <div className="passport-share">
      <div className="actions">
        <Button
          variant="secondary"
          onClick={() => {
            void share();
          }}
        >
          {t("Share", "አጋራ")}
        </Button>
        <Button
          variant="quiet"
          onClick={() => {
            void copy();
          }}
        >
          {t("Copy link", "አገናኝ ቅዳ")}
        </Button>
      </div>
      <span role="status">{notice}</span>
      {manual && (
        <input
          readOnly
          value={url}
          aria-label={t("Passport link", "የፓስፖርት አገናኝ")}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  );
}
