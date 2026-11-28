"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, Input, Select } from "@/components/ui";
import { translator, type Locale } from "@/lib/i18n";
export function ArchiveForm({
  productId,
  units,
  locale,
}: {
  productId: string;
  units: { id: string; assetAddress: string }[];
  locale: Locale;
}) {
  const { t } = translator(locale),
    router = useRouter();
  const [unit, setUnit] = useState(units[0]?.id ?? ""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const txId = new FormData(e.currentTarget).get("txId");
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/catalog/archive", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ productId, unitId: unit, txId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error?.message);
      }
      setMessage(t("Archive checked and linked.", "ቋሚ ቅጂው ተረጋግጦ ተያይዟል።"));
      router.refresh();
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : t("Try again.", "እንደገና ይሞክሩ።"),
      );
    } finally {
      setBusy(false);
    }
  }
  if (!units.length) return null;
  return (
    <details className="coop-record">
      <summary>{t("Add a permanent story copy", "የታሪኩን ቋሚ ቅጂ ያክሉ")}</summary>
      <form className="catalog-form stack" onSubmit={confirm}>
        <Select
          id="archUnit"
          label={t("Choose a passport", "ፓስፖርት ይምረጡ")}
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
        >
          {units.map((u, i) => (
            <option key={u.id} value={u.id}>
              {i + 1} · {u.assetAddress}
            </option>
          ))}
        </Select>
        <a href={"/api/catalog/archive/" + productId + "/" + unit} download>
          {t("Download its signed story", "የተፈረመውን ታሪክ ያውርዱ")}
        </a>
        <p>
          {t(
            "Upload this exact file to Arweave as a native transaction. After confirmation, paste its ID below.",
            "ያለምንም ለውጥ ፋይሉን በArweave ቀጥታ ይስቀሉ። ሲረጋገጥ የምዝገባ ቁጥሩን ከታች ያስገቡ።",
          )}
        </p>
        <Input
          id="txId"
          name="txId"
          pattern="[A-Za-z0-9_\-]{43}"
          required
          label={t("Arweave transaction ID", "የArweave ምዝገባ ቁጥር")}
        />
        <Button type="submit" disabled={busy}>
          {t("Check and link the archive", "ቋሚ ቅጂውን አረጋግጠው ያያይዙ")}
        </Button>
        {message && <p role="status">{message}</p>}
      </form>
    </details>
  );
}
