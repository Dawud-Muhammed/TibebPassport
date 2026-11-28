import {getCalendar} from "@/lib/i18n/calendar";
import bs58 from "bs58";
import { z } from "zod";
import { signatureSchema } from "@/lib/domain/schemas";
import type { VerificationReport } from "@/lib/domain/types";
import { getServerEnv } from "@/lib/env";
import { translator, type Locale } from "@/lib/i18n";
import { readHistoricalSale } from "@/lib/solana/receipt";
import { explorerAddress, explorerTx } from "@/lib/solana/explorer";
import { getUmi } from "@/lib/solana/umi";
import { getStore } from "@/lib/store";

async function sales(report: VerificationReport) {
  const receipts = await getStore()
    .list("receipts")
    .catch(() => []);
  const stored = receipts
    .filter((row) => row.assetAddress === report.address)
    .map((row) => ({ signature: row.signature, date: row.soldAt }));
  const { issuerWallet, collectionAddress } = report.proof;
  if (
    stored.length ||
    !issuerWallet ||
    !collectionAddress ||
    !report.owner ||
    report.owner === issuerWallet
  )
    return stored;
  // Shared read-only stores may lack a receipt. Require both signatures and the complete sale transaction.
  try {
    const treasury = getServerEnv().TIBEB_TREASURY_PUBKEY;
    if (!treasury) return stored;
    const umi = await getUmi();
    const history = z
      .array(
        z.object({
          signature: signatureSchema,
          memo: z.string().nullable(),
          err: z.unknown(),
        }),
      )
      .parse(
        await umi.rpc.call<unknown>("getSignaturesForAddress", [
          report.address,
          { limit: 24, commitment: "confirmed" },
        ]),
      );
    for (const entry of history
      .filter((row) => !row.err && row.memo?.includes("tibeb:sale:v1|"))
      .slice(0, 3)) {
      const tx = await umi.rpc.getTransaction(bs58.decode(entry.signature), {
        commitment: "confirmed",
      });
      if (!tx) continue;
      const sale = readHistoricalSale(umi, tx, entry.signature, {
        assetAddress: report.address,
        collectionAddress,
        cooperativeWallet: issuerWallet,
        treasuryWallet: treasury,
      });
      if (sale)
        stored.push({ signature: sale.signature, date: sale.soldAt ?? "" });
    }
  } catch {
    /* A history endpoint can be unavailable while the current owner is readable. */
  }
  return stored;
}
export async function PassportProvenance({
  report,
  locale,
}: {
  report: VerificationReport;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const {formatDate}=await getCalendar(locale);
  const records = await sales(report);
  return (
    <section className="passport-section">
      <h2>{t("Ownership history", "የባለቤትነት ታሪክ")}</h2>
      <ol className="passport-history">
        {report.proof.mintSignature && (
          <li>
            <a href={explorerTx(report.proof.mintSignature)}>
              {t("Passport registered", "ፓስፖርቱ ተመዝግቧል")}
            </a>
          </li>
        )}
        {records.map((sale) => (
          <li key={sale.signature}>
            <a href={explorerTx(sale.signature)}>
              {t("Sold via Tibeb", "በጥበብ ተሽጧል")}
            </a>
            {sale.date && (
              <time dateTime={sale.date}>
                {formatDate(sale.date)}
              </time>
            )}
          </li>
        ))}
        <li>
          <strong>{t("Current holder", "የአሁኑ ባለቤት")}</strong>
          {report.owner ? (
            <a href={explorerAddress(report.owner)}>
              {t("View the holder’s public account", "የባለቤቱን ይፋዊ መለያ ይመልከቱ")}
            </a>
          ) : (
            <p>
              {t("Ownership has not been confirmed.", "ባለቤትነቱ ገና አልተረጋገጠም።")}
            </p>
          )}
        </li>
      </ol>
    </section>
  );
}
