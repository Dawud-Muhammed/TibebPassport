"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { translator, type Locale } from "@/lib/i18n";
import { Button, Input } from "./ui";

export function CoopGate({ locale }: { locale: Locale }) {
  const { t } = translator(locale);
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setPending(true);
    setMessage("");
    try {
      const response = await fetch("/api/coop/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: new FormData(form).get("code") }),
      });
      if (!response.ok) {
        setMessage(
          response.status === 401
            ? t(
                "Check the access code and try again.",
                "የመግቢያውን ኮድ ያረጋግጡና እንደገና ይሞክሩ።",
              )
            : response.status === 429
              ? t(
                  "Too many attempts. Try again in an hour.",
                  "ብዙ ሙከራዎች ተደርገዋል። ከአንድ ሰዓት በኋላ ይሞክሩ።",
                )
              : t(
                  "We couldn’t open your cooperative’s page. Try again.",
                  "የማኅበሩ ገጽ ሊከፈት አልቻለም። እንደገና ይሞክሩ።",
                ),
        );
        return;
      }
      router.replace("/coop/items");
      router.refresh();
    } catch {
      setMessage(
        t("Check your connection and try again.", "ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።"),
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form
      className="coop-gate"
      onSubmit={(event) => {
        void submit(event);
      }}
    >
      <p>
        {t(
          "Enter the access code from your cooperative.",
          "ከማኅበርዎ ያገኙትን የመግቢያ ኮድ ያስገቡ።",
        )}
      </p>
      <Input
        id="coop-code"
        name="code"
        type="password"
        autoComplete="current-password"
        required
        maxLength={256}
        label={t("Access code", "የመግቢያ ኮድ")}
      />
      <Button type="submit" disabled={pending}>
        {pending ? t("Checking code…", "ኮዱን እያጣራ…") : t("Sign in", "ይግቡ")}
      </Button>
      <p role="status">{message}</p>
    </form>
  );
}

export function ListingControl({
  id,
  listed,
  locale,
}: {
  id: string;
  listed: boolean;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function toggle() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/items/${encodeURIComponent(id)}/listing`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ listed: !listed }),
        },
      );
      if (response.status === 401) {
        router.replace("/coop");
        router.refresh();
        return;
      }
      if (response.ok) {
        setMessage(
          listed
            ? t("Removed from the shop.", "ከገበያው ወጥቷል።")
            : t("Listed in the shop.", "በገበያው ቀርቧል።"),
        );
        router.refresh();
      } else {
        setMessage(
          response.status === 409
            ? t(
                "Check that your cooperative still holds this passport, then refresh.",
                "ማኅበርዎ ፓስፖርቱን መያዙን አረጋግጠው ገጹን ያድሱ።",
              )
            : t(
                "The shop could not update this listing. Try again.",
                "የገበያውን ምዝገባ ማዘመን አልተቻለም። እንደገና ይሞክሩ።",
              ),
        );
      }
    } catch {
      setMessage(
        t("Check your connection and try again.", "ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <Button
        variant="secondary"
        aria-pressed={listed}
        disabled={busy}
        onClick={() => {
          void toggle();
        }}
      >
        {busy
          ? t("Updating…", "እያዘመነ…")
          : listed
            ? t("Remove from Tibeb shop", "ከጥበብ ገበያ አውጣ")
            : t("List in Tibeb shop", "በጥበብ ገበያ አቅርብ")}
      </Button>
      <p role="status">{message}</p>
    </div>
  );
}
