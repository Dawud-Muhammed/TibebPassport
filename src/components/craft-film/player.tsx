import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  Player,
  type PlayerRef,
  type CallbackListener,
} from "@remotion/player";
import { translator, type Locale } from "@/lib/i18n";
import { ChapterButton } from "./chapter-button";
import { CraftComposition } from "./composition";
import { chapterFrames, chapters, duration, fps } from "./story";

export interface FilmPlayerProps {
  locale: Locale;
  playOnOpen: boolean;
}

function subscribeToReducedMotion(listener: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}
function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function FilmPlayer({ locale, playOnOpen }: FilmPlayerProps) {
  const { t } = translator(locale);
  const player = useRef<PlayerRef>(null);
  const playButton = useRef<HTMLButtonElement>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    prefersReducedMotion,
    () => true,
  );
  const [playing, setPlaying] = useState(playOnOpen && !reducedMotion);
  const [frame, setFrame] = useState(0);
  const [failed, setFailed] = useState(false);
  const entries = chapters[locale];
  const chapter = Math.floor(frame / chapterFrames);

  useEffect(() => {
    const instance = player.current;
    if (!instance) return;
    const onFrame: CallbackListener<"frameupdate"> = (event) =>
      setFrame(event.detail.frame);
    const syncFrame = () => setFrame(instance.getCurrentFrame());
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onError = () => setFailed(true);
    instance.addEventListener("frameupdate", onFrame);
    instance.addEventListener("seeked", syncFrame);
    instance.addEventListener("play", onPlay);
    instance.addEventListener("pause", onPause);
    instance.addEventListener("ended", onPause);
    instance.addEventListener("error", onError);
    playButton.current?.focus({ preventScroll: true });
    return () => {
      instance.removeEventListener("frameupdate", onFrame);
      instance.removeEventListener("seeked", syncFrame);
      instance.removeEventListener("play", onPlay);
      instance.removeEventListener("pause", onPause);
      instance.removeEventListener("ended", onPause);
      instance.removeEventListener("error", onError);
    };
  }, []);
  useEffect(() => {
    if (reducedMotion) player.current?.pause();
  }, [reducedMotion]);

  const failMessage = t(
    "Playback is unavailable. Read the film transcript below.",
    "ፊልሙ ሊጫወት አልቻለም። ከታች ያለውን ጽሑፍ ያንብቡ።",
  );
  const fallback = () => (
    <p className="film-failed" role="alert">
      {failMessage}
    </p>
  );
  function seek(next: number) {
    player.current?.seekTo(next);
    setFrame(next);
  }
  return (
    <div className="craft-film-player">
      <Player
        ref={player}
        className="craft-film-screen"
        style={{ width: "100%" }}
        component={CraftComposition}
        inputProps={{ locale, reducedMotion }}
        fps={fps}
        durationInFrames={duration}
        compositionWidth={960}
        compositionHeight={660}
        autoPlay={playOnOpen && !reducedMotion}
        controls={false}
        clickToPlay={false}
        doubleClickToFullscreen={false}
        spaceKeyToPlayOrPause={false}
        allowFullscreen={false}
        numberOfSharedAudioTags={0}
        moveToBeginningWhenEnded={false}
        errorFallback={fallback}
      />
      {!failed && (
        <div className="craft-film-controls">
          <div className="film-transport">
            <button
              ref={playButton}
              className="film-play-toggle"
              type="button"
              onClick={(event) => {
                if (playing) {
                  player.current?.pause();
                  return;
                }
                if (frame >= duration - 1) seek(0);
                player.current?.play(event);
              }}
            >
              <span aria-hidden="true">{playing ? "Ⅱ" : "▶"}</span>
              {playing
                ? t("Pause", "አቁም")
                : frame >= duration - 1
                  ? t("Replay", "ደግሞ አጫውት")
                  : t("Play", "አጫውት")}
            </button>
            <input
              aria-label={t("Film position", "የፊልሙ ቦታ")}
              type="range"
              min={0}
              max={duration - 1}
              value={frame}
              aria-valuetext={
                Math.floor(frame / fps) + " / 12 " + t("seconds", "ሰከንድ")
              }
              onChange={(event) => seek(Number(event.currentTarget.value))}
            />
            <time>
              {"0:" +
                String(Math.min(12, Math.round(frame / fps))).padStart(
                  2,
                  "0",
                )}{" "}
              / 0:12
            </time>
          </div>
          <div
            className="film-chapters"
            role="group"
            aria-label={t("Film chapters", "የፊልም ምዕራፎች")}
          >
            {entries.map((entry, i) => (
              <button
                key={entry.title}
                type="button"
                aria-pressed={i === chapter}
                onClick={() => seek(i * chapterFrames)}
              >
                {entry.title}
              </button>
            ))}
            <ChapterButton
              reducedMotion={reducedMotion}
              label={t("Next chapter", "ቀጣዩ ምዕራፍ")}
              onNext={() =>
                seek(((chapter + 1) % entries.length) * chapterFrames)
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
