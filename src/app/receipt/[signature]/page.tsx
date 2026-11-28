import { TibebBand } from "@/components/tibeb-band";
import { LinkButton, NetworkBadge } from "@/components/ui";
import { signatureSchema } from "@/lib/domain/schemas";
import { getT } from "@/lib/i18n/server";
import { explorerAddress, explorerTx } from "@/lib/solana/explorer";
import { findReceipt } from "@/lib/solana/receipt";
import "./receipt.css";

export async function generateMetadata() {
  const { t } = await getT();
  return {
    title: t("Purchase receipt · Tibeb Passport", "የግዢ ደረሰኝ · ጥበብ ፓስፖርት"),
  };
}

export default async function ReceiptPage({
  params,
}: {
  params: Promise<{ signature: string }>;
}) {
  const [{ t, locale }, { signature }] = await Promise.all([getT(), params]);
  const valid = signatureSchema.safeParse(signature).success;
  const receipt = valid
    ? await findReceipt(signature).catch(() => undefined)
    : null;
  if (!receipt)
    return (
      <main className="receipt-page stack">
        <h1>{t("Receipt unavailable", "ደረሰኙ አይገኝም")}</h1>
        <p>
          {!valid
            ? t(
                "This receipt link is incomplete or incorrect. Open the link you received after your purchase.",
                "የደረሰኙ አገናኝ ያልተሟላ ወይም የተሳሳተ ነው። ከግዢዎ በኋላ ያገኙትን አገናኝ ይክፈቱ።",
              )
            : receipt === undefined
              ? t(
                  "The purchase record could not be checked. Try opening this receipt again in a moment.",
                  "የግዢውን መዝገብ ማጣራት አልተቻለም። ትንሽ ቆይተው ደረሰኙን እንደገና ይክፈቱ።",
                )
              : t(
                  "We couldn’t find a completed purchase for this receipt. If you just paid, check again in a moment.",
                  "ለዚህ ደረሰኝ የተጠናቀቀ ግዢ አልተገኘም። አሁን ከከፈሉ ትንሽ ቆይተው ደግመው ያጣሩ።",
                )}
        </p>
        <div className="actions">
          {valid && (
            <LinkButton href={"/receipt/" + signature}>
              {t("Check again", "እንደገና ያጣሩ")}
            </LinkButton>
          )}
          <LinkButton href="/me" variant="secondary">
            {t("passports")}
          </LinkButton>
          {valid && (
            <LinkButton href={explorerTx(signature)} variant="quiet">
              {t("View public payment record", "ይፋዊውን የክፍያ መዝገብ ይመልከቱ")}
            </LinkButton>
          )}
        </div>
      </main>
    );
  const sol = (lamports: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 9 }).format(
      `${BigInt(lamports)}e-9` as `${number}`,
    );
  const unit = t("test SOL", "የሙከራ SOL");
  return (
    <main className="receipt-page">
      <article className="receipt-paper">
        <TibebBand seed={receipt.assetAddress} size="hairline" />
        <div className="receipt-body stack">
          <header className="stack">
            <NetworkBadge locale={locale} />
            <h1>{t("Purchase receipt", "የግዢ ደረሰኝ")}</h1>
            <p>
              {t(
                "The cooperative received the practice payment. The buyer received the scarf’s digital passport.",
                "ማኅበሩ የሙከራ ክፍያውን ተቀብሏል። ገዢው የሻርፑን ዲጂታል ፓስፖርት ተቀብሏል።",
              )}
            </p>
            {receipt.soldAt && (
              <time dateTime={receipt.soldAt}>
                {new Intl.DateTimeFormat(locale, {
                  dateStyle: "long",
                  timeStyle: "short",
                  timeZone: "UTC",
                }).format(new Date(receipt.soldAt))}{" "}
                UTC
              </time>
            )}
          </header>
          <section className="stack">
            <h2>{t("Payment breakdown", "የክፍያ ድርሻ")}</h2>
            <dl className="receipt-split">
              {receipt.priceEtb !== null && (
                <div>
                  <dt>{t("Listed price in birr", "የተጠቀሰው ዋጋ በብር")}</dt>
                  <dd>
                    {new Intl.NumberFormat(locale, {
                      style: "currency",
                      currency: "ETB",
                    }).format(receipt.priceEtb)}
                  </dd>
                </div>
              )}
              <div>
                <dt>{t("Cooperative received", "ማኅበሩ የተቀበለው")}</dt>
                <dd>
                  {sol(receipt.priceLamports - receipt.commissionLamports)}{" "}
                  {unit}
                </dd>
              </div>
              <div>
                <dt>{t("Tibeb received", "ጥበብ የተቀበለው")}</dt>
                <dd>
                  {sol(receipt.commissionLamports)} {unit}
                </dd>
              </div>
              <div className="receipt-total">
                <dt>{t("Purchase total", "ጠቅላላ የግዢ ዋጋ")}</dt>
                <dd>
                  {sol(receipt.priceLamports)} {unit}
                </dd>
              </div>
            </dl>
          </section>
          <details className="receipt-details-toggle">
            <summary>
              {t("Show public payment details", "ይፋዊውን የክፍያ ዝርዝር አሳይ")}
            </summary>
            <dl className="receipt-details">
              {[
                [
                  t("Payment reference", "የክፍያ መለያ"),
                  signature,
                  explorerTx(signature),
                ],
                [
                  t("Buyer wallet", "የገዢው ቦርሳ"),
                  receipt.buyer,
                  explorerAddress(receipt.buyer),
                ],
                [
                  t("Cooperative wallet", "የማኅበሩ ቦርሳ"),
                  receipt.cooperativeWallet,
                  explorerAddress(receipt.cooperativeWallet),
                ],
                [
                  t("Tibeb’s wallet", "የጥበብ ቦርሳ"),
                  receipt.treasuryWallet,
                  explorerAddress(receipt.treasuryWallet),
                ],
                [
                  t("Passport on Solana", "ፓስፖርቱ በሶላና"),
                  receipt.assetAddress,
                  explorerAddress(receipt.assetAddress),
                ],
              ].map(([label, value, url]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>
                    <a href={url} className="mono">
                      {value}
                    </a>
                  </dd>
                </div>
              ))}
            </dl>
          </details>
          <div className="actions">
            <LinkButton href={"/p/" + receipt.assetAddress}>
              {t("Open passport", "ፓስፖርቱን ይክፈቱ")}
            </LinkButton>
            <LinkButton
              href={"/me?wallet=" + receipt.buyer}
              variant="secondary"
            >
              {t("passports")}
            </LinkButton>
          </div>
        </div>
      </article>
    </main>
  );
}
