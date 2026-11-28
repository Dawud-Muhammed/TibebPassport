"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./ui";
import { translator, type Locale } from "@/lib/i18n";
export function RegistryAction({ id, locale }: { id: string; locale: Locale }) {
  const { t } = translator(locale),
    router = useRouter(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function publish() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/registry/" + id, { method: "POST" });
      if (!response.ok) throw new Error();
      setMessage(t("The public decision was confirmed.", "ይፋዊው ውሳኔ ተረጋግጧል።"));
      router.refresh();
    } catch {
      setMessage(
        t(
          "The public decision could not be confirmed. Keep the saved decision and retry.",
          "ይፋዊው ውሳኔ አልተረጋገጠም። የተቀመጠውን ውሳኔ ይጠብቁና ይድገሙ።",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Button
        variant="secondary"
        disabled={busy}
        onClick={() => void publish()}
      >
        {t("Publish current decision", "የአሁኑን ውሳኔ ይመዝግቡ")}
      </Button>
      {message && <p role="status">{message}</p>}
    </>
  );
}
