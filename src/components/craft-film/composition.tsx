import { interpolate, useCurrentFrame } from "remotion";
import { DocumentImage } from "@/components/document-image";
import type { Locale } from "@/lib/i18n";
import { chapterFrames, chapters } from "./story";

export function CraftComposition({
  locale,
  reducedMotion,
}: {
  locale: Locale;
  reducedMotion: boolean;
}) {
  const frame = useCurrentFrame();
  const scene = Math.floor(frame / chapterFrames);
  const localFrame = frame % chapterFrames;
  const chapter = chapters[locale][scene]!;
  const slide = reducedMotion
    ? 0
    : interpolate(localFrame, [0, 16, chapterFrames], [24, 0, -6], {
        extrapolateRight: "clamp",
      });
  return (
    <div className={"film-composition film-scene-" + scene} aria-hidden="true">
      <div className="film-scene-art">
        {scene === 0 ? (
          <DocumentImage
            className="film-loom"
            src="/crafts/loom-small.webp"
            alt=""
            width={820}
            height={867}
            eager
          />
        ) : scene === 1 ? (
          <div
            className="film-hangtag"
            style={{ transform: "translateX(" + slide + "px) rotate(-8deg)" }}
          >
            <b>TIBEB</b>
            <DocumentImage
              src="/crafts/textile.webp"
              alt=""
              width={398}
              height={388}
              eager
            />
          </div>
        ) : (
          <div
            className="film-paper"
            style={{ transform: "translateY(" + slide + "px) rotate(3deg)" }}
          >
            <b>Tibeb Passport</b>
            <DocumentImage
              src="/crafts/textile.webp"
              alt=""
              width={398}
              height={388}
              eager
            />
            <div className="film-paper-rules" />
          </div>
        )}
      </div>
      <div
        className="film-intertitle"
        style={{ transform: "translateY(" + slide / 2 + "px)" }}
      >
        <strong>{chapter.title}</strong>
        <p>{chapter.line}</p>
      </div>
    </div>
  );
}
