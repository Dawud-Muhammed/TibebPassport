"use client";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { translator, type Locale } from "@/lib/i18n";
import { Button } from "@/components/ui";
import { WalletChooser, type WalletSession } from "@/components/wallet-chooser";
import { claimMessage } from "@/lib/commerce/claim-message";
type Action =
  | "pay"
  | "cancel"
  | "refresh"
  | "recover_refund"
  | "accept"
  | "pack"
  | "ship"
  | "deliver"
  | "confirm"
  | "dispute"
  | "respond"
  | "resolve"
  | "refund";
async function post(path: string, body: unknown) {
  const r = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data.error?.message ?? "Please try again.");
  return data;
}
export function OrderAction({
  id,
  action,
  label,
  prompt,
  international,
  locale,
}: {
  id: string;
  action: Action;
  label: string;
  prompt?: string;
  international?: boolean;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    router = useRouter();
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const form = e.currentTarget;
    try {
      const fields = new FormData(form),
        value = fields.get("value") ?? "";
      const customs = international
        ? {
            carrier: fields.get("carrier"),
            declaration: fields.get("declaration"),
            originCertificate: fields.get("originCertificate"),
          }
        : undefined;
      const data = await post("/api/commerce/action", {
        orderId: id,
        action,
        value,
        customs,
      });
      if (data.url) window.location.assign(data.url);
      else {
        form.reset();
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Please try again.", "እንደገና ይሞክሩ።"),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="order-action" onSubmit={submit}>
      {prompt && (
        <label>
          {prompt}
          <input
            name="value"
            required
            maxLength={action === "deliver" ? 6 : 1000}
            minLength={action === "deliver" ? 6 : action === "ship" ? 2 : 5}
            inputMode={action === "deliver" ? "numeric" : "text"}
          />
        </label>
      )}
      {international && (
        <>
          <label>
            {t("Carrier", "የጭነት አቅራቢ")}
            <input name="carrier" required minLength={2} maxLength={90} />
          </label>
          <label>
            {t("Customs declaration reference", "የጉምሩክ ማስታወቂያ መለያ")}
            <input name="declaration" required minLength={2} maxLength={180} />
          </label>
          <label>
            {t("Certificate of origin reference", "የመነሻ ሀገር ማረጋገጫ መለያ")}
            <input
              name="originCertificate"
              required
              minLength={2}
              maxLength={180}
            />
          </label>
        </>
      )}
      <Button
        type="submit"
        variant={
          action === "pay" || action === "confirm" ? "primary" : "secondary"
        }
        disabled={busy}
      >
        {busy ? t("Please wait…", "ይጠብቁ…") : label}
      </Button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
export function CheckReturn({ id, locale }: { id: string; locale: Locale }) {
  const router = useRouter(),
    { t } = translator(locale);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    post("/api/commerce/action", { orderId: id, action: "refresh" })
      .then(() => {
        if (active) router.replace("/orders#o-" + id);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [id, router]);
  return (
    <p role="status">
      {failed
        ? t(
            "Payment confirmation is pending. Use Check status below.",
            "ክፍያው ገና አልተረጋገጠም። ሁኔታውን ያረጋግጡ።",
          )
        : t("Checking your payment with Chapa…", "ክፍያዎን ከቻፓ ጋር በማረጋገጥ ላይ…")}
    </p>
  );
}
export function ClaimButton({
  id,
  unitId,
  locale,
}: {
  id: string;
  unitId: string;
  locale: Locale;
}) {
  const { t } = translator(locale),
    router = useRouter();
  const [wallet, setWallet] = useState<WalletSession | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function claim() {
    if (!wallet?.signMessage) return;
    setBusy(true);
    try {
      const address = wallet.address,
        signature = await wallet.signMessage(claimMessage(id, unitId, address));
      await post("/api/commerce/claim", {
        orderId: id,
        unitId,
        address,
        signature,
      });
      router.refresh();
    } catch {
      setMessage(
        t(
          "The transfer could not be confirmed. Open your wallet, check the request and try again.",
          "ዝውውሩን ማረጋገጥ አልተቻለም። ቦርሳዎን ከፍተው ይሞክሩ።",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details>
      <summary>{t("Move to my personal wallet", "ወደ ግል ቦርሳዬ አዛውር")}</summary>
      <p>
        {t(
          "Connect the wallet where you want to keep this practice passport. Approve the message to confirm the destination.",
          "ይህን የሙከራ ፓስፖርት ወደሚያስቀምጡበት ቦርሳ ያገናኙ። መድረሻውን ለማረጋገጥ መልእክቱን ይፈርሙ።",
        )}
      </p>
      <WalletChooser
        locale={locale}
        onConnect={() => {}}
        onSession={setWallet}
      />
      {wallet && (
        <p>
          <code>{wallet.address}</code>{" "}
          <Button onClick={claim} disabled={busy}>
            {t("Confirm transfer", "ዝውውሩን አረጋግጥ")}
          </Button>
        </p>
      )}
      {message && <p role="alert">{message}</p>}
    </details>
  );
}
