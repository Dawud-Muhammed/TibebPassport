import { PurchaseButton } from "@/components/purchase-button";
import { LinkButton, StatusPill } from "@/components/ui";
import type { Cooperative, CraftItem } from "@/lib/domain/types";
import { getServerEnv } from "@/lib/env";
import { translator, type Locale } from "@/lib/i18n";
import { verifyPassport } from "@/lib/solana/verify";
import { localized } from "../presentation";

export async function PurchaseStatus({
  item,
  cooperative,
  address,
  locale,
}: {
  item: CraftItem;
  cooperative: Cooperative | null;
  address?: string;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const { DEMO_ETB_PER_SOL: rate, TIBEB_COMMISSION_BPS: bps } = getServerEnv();
  const report = address
    ? await verifyPassport(address).catch(() => null)
    : null;
  const verified =
    !!item.assetAddress &&
    !!cooperative &&
    cooperative.status === "verified" &&
    report?.verdict === "verified" &&
    report.proof.issuerWallet === cooperative.wallet &&
    !!item.collectionAddress &&
    report.proof.collectionAddress === item.collectionAddress;
  const eligible =
    verified && item.listed && report.owner === cooperative.wallet;
  let message;
  if (!item.assetAddress) {
    message = t(
      "You can read this scarf’s story. Buying will open once its passport is registered and checked.",
      "የዚህን ሻርፕ ታሪክ ማንበብ ይችላሉ። ፓስፖርቱ ሲመዘገብና ሲረጋገጥ ለግዢ ይቀርባል።",
    );
  } else if (!report || report.verdict === "unavailable") {
    message = t(
      "We can’t check this passport right now. Refresh the page to try again.",
      "አሁን ይህን ፓስፖርት ማጣራት አልተቻለም። ለመሞከር ገጹን እንደገና ይጫኑ።",
    );
  } else if (!verified) {
    message = t(
      "The passport could not be verified for this listing.",
      "የዚህን ሻርፕ ፓስፖርት ማረጋገጥ አልተቻለም።",
    );
  } else if (report.owner !== cooperative.wallet) {
    message = t(
      "Someone else now holds this passport. This scarf is no longer available here.",
      "ፓስፖርቱን አሁን ሌላ ሰው ይዟል። ይህ ሻርፕ ከእንግዲህ እዚህ ለግዢ አይገኝም።",
    );
  } else if (!item.listed) {
    message = t(
      "The cooperative has not listed this scarf for sale.",
      "ማኅበሩ ይህን ሻርፕ ለሽያጭ አላቀረበም።",
    );
  }
  return (
    <section
      className="shop-purchase stack"
      aria-label={t("Purchase and verification", "ግዢ እና ማረጋገጫ")}
    >
      {verified && (
        <div>
          <StatusPill tone="success">
            {t("Vouched for by", "ምስክርነት የሰጠው")}{" "}
            {localized(cooperative.name, locale)}
          </StatusPill>
        </div>
      )}
      {message && <p>{message}</p>}
      <div className="actions">
        <PurchaseButton
          itemId={item.id}
          priceEtb={item.priceEtb}
          rate={rate}
          bps={bps}
          locale={locale}
          recoveryOnly={!eligible}
        />
        {address && (
          <LinkButton
            variant={eligible ? "secondary" : "primary"}
            href={"/p/" + address}
          >
            {t("View full passport", "ሙሉ ፓስፖርት ይመልከቱ")}
          </LinkButton>
        )}
      </div>
    </section>
  );
}
