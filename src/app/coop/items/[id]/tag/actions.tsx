"use client";
import { useState } from "react";
import { Button, LinkButton } from "@/components/ui";
import { translator, type Locale } from "@/lib/i18n";

export function TagActions({
  source,
  id,
  locale,
}: {
  source: string;
  id: string;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const [pending, setPending] = useState(false),
    [failed, setFailed] = useState(false);
  async function png() {
    setPending(true);
    setFailed(false);
    try {
      const img = new Image();
      img.src = source;
      await img.decode();
      // 600 px over 50 mm is approximately 305 dpi.
      const canvas = document.createElement("canvas");
      canvas.width = 600;
      canvas.height = 1080;
      const context = canvas.getContext("2d");
      if (!context) throw new Error();
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      const file = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error())),
          "image/png",
        ),
      );
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = id + "-tag.png";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <div className="stack">
      <div className="actions">
        <Button onClick={() => window.print()}>
          {t("Print tag", "መለያውን አትም")}
        </Button>
        <LinkButton
          variant="secondary"
          href={source + "?download=1"}
          download={id + "-tag.svg"}
        >
          {t("Save print file", "ለሕትመት ያስቀምጡ")}
        </LinkButton>
        <Button
          variant="quiet"
          disabled={pending}
          onClick={() => {
            void png();
          }}
        >
          {t("Save tag as an image", "መለያውን በምስል ያስቀምጡ")}
        </Button>
      </div>
      {failed && (
        <p role="alert">
          {t(
            "The image could not be saved. Try again or choose “Save print file”.",
            "ምስሉን ማስቀመጥ አልተቻለም። እንደገና ይሞክሩ ወይም «ለሕትመት ያስቀምጡ» ይምረጡ።",
          )}
        </p>
      )}
    </div>
  );
}
