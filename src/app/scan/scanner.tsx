"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, Input } from "@/components/ui";
import { useT } from "@/lib/i18n/client";
import { passportAddress } from "./parse";
import type { CameraFailure } from "./camera";

export function Scanner() {
  const { t } = useT();
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const [running, setRunning] = useState(false);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState<CameraFailure | null>(null);
  const [invalidQr, setInvalidQr] = useState(false);
  const [text, setText] = useState("");
  const [invalidInput, setInvalidInput] = useState(false);
  const [offline, setOffline] = useState(false);
  const [pending, startTransition] = useTransition();

  const open = useCallback(
    (value: string) => {
      const address = passportAddress(value, window.location.origin);
      if (!address) return false;
      setRunning(false);
      if (!window.navigator.onLine) {
        setText(address);
        setOffline(true);
        return true;
      }
      setOffline(false);
      const tagged = value.trim().startsWith(window.location.origin + "/tag/");
      startTransition(() => router.push((tagged ? "/tag/" : "/p/") + address));
      return true;
    },
    [router],
  );

  useEffect(() => {
    if (!running || !video.current) return;
    const element = video.current;
    const controller = new AbortController();
    const { signal } = controller;
    function failed(reason: CameraFailure) {
      if (!signal.aborted) {
        setFailure(reason);
        setRunning(false);
      }
    }
    async function start() {
      const camera = await import("./camera");
      if (signal.aborted) return;
      try {
        await camera.startCamera(
          element,
          signal,
          () => setReady(true),
          (value) => setInvalidQr(!open(value)),
          () => failed("busy"),
        );
      } catch (error) {
        failed(camera.cameraFailure(error));
      }
    }
    void start().catch(() => failed("busy"));
    return () => controller.abort();
  }, [running, open]);

  const message =
    failure === "denied"
      ? t(
          "Camera access was denied. Allow the camera in your browser settings or paste the tag link.",
          "ካሜራውን ለመጠቀም ፍቃድ አልተሰጠም። በአሳሽዎ ቅንብር ይፍቀዱ ወይም የመለያውን አገናኝ ይለጥፉ።",
        )
      : failure === "missing"
        ? t(
            "No camera is available. Paste the passport link or address below.",
            "ካሜራ አልተገኘም። የፓስፖርቱን አገናኝ ወይም አድራሻ ከታች ይለጥፉ።",
          )
        : t(
            "The camera could not read the tag. Close other camera apps and try again, or enter the link.",
            "ካሜራው መለያውን ማንበብ አልቻለም። ሌሎች የካሜራ መተግበሪያዎችን ዝጉና እንደገና ይሞክሩ፤ ወይም አገናኙን ያስገቡ።",
          );
  const invalid = t(
    "Use a Tibeb passport link from this site or a complete passport address.",
    "የዚህን ድረ ገጽ የጥበብ ፓስፖርት አገናኝ ወይም ሙሉ የፓስፖርት አድራሻ ያስገቡ።",
  );

  return (
    <div className="scan-grid">
      <section className="scan-camera" aria-label={t("QR camera", "የQR ካሜራ")}>
        <div className="scan-viewfinder">
          <div className="scan-corners" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
          {running && (
            <video
              ref={video}
              className="scan-video"
              autoPlay
              playsInline
              muted
              aria-label={t("Live camera preview", "የካሜራ እይታ")}
            />
          )}
          {!running && (
            <svg
              className="scan-glyph"
              width="80"
              height="80"
              viewBox="0 0 80 80"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
            >
              <path d="m9 27 15-1 6-9h20l6 9 15 1v35H9z" />
              <circle cx="40" cy="44" r="11" />
              <path d="M58 33h6" />
            </svg>
          )}
        </div>
        <div className="scan-controls">
          <Button
            disabled={pending}
            onClick={() => {
              setReady(false);
              setFailure(null);
              setInvalidQr(false);
              setRunning(!running);
            }}
          >
            {running
              ? t("Stop camera", "ካሜራውን አቁም")
              : t("Start camera", "ካሜራውን ክፈት")}
          </Button>
          <span role="status">
            {running
              ? ready
                ? t("Hold the tag inside the frame.", "መለያውን በማዕቀፉ ውስጥ ያስቀምጡ።")
                : t("Waiting for camera access…", "የካሜራ ፍቃድ በመጠበቅ ላይ…")
              : null}
          </span>
        </div>
        {failure && (
          <p role="alert" className="scan-notice">
            {message}
          </p>
        )}
        {running && invalidQr && (
          <p role="alert" className="scan-notice">
            {invalid}
          </p>
        )}
      </section>
      <form
        className="scan-manual stack"
        onSubmit={(event) => {
          event.preventDefault();
          setInvalidInput(!open(text));
        }}
      >
        <h2>{t("Paste a passport link", "የፓስፖርቱን አገናኝ ይለጥፉ")}</h2>
        <Input
          id="passport-link"
          label={t("Passport link or address", "የፓስፖርት አገናኝ ወይም አድራሻ")}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={2048}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setInvalidInput(false);
            setOffline(false);
          }}
          error={invalidInput ? invalid : undefined}
        />
        {offline && (
          <p role="alert" className="scan-notice">
            {t(
              "You’re offline. Your address is saved here. Reconnect and open the passport again.",
              "ከኢንተርኔት ተቋርጠዋል። አድራሻዎ እዚህ ተቀምጧል። እንደገና ተገናኝተው ፓስፖርቱን ይክፈቱ።",
            )}
          </p>
        )}
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending
            ? t("Opening passport…", "ፓስፖርቱን በመክፈት ላይ…")
            : t("Open passport", "ፓስፖርት ክፈት")}
        </Button>
      </form>
    </div>
  );
}
