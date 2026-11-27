import type { CheckId, VerificationReport } from "@/lib/domain/types";
import { translator, type Locale } from "@/lib/i18n";
import {
  coreExplorer,
  explorerAddress,
  explorerTx,
} from "@/lib/solana/explorer";
import { AddressChip, CopyField, ProofDrawer } from "./controls";
import { LinkButton, Skeleton, Stamp, StatusPill } from "./ui";

export function PassportLoading({ locale }: { locale: Locale }) {
  const { t } = translator(locale);
  return (
    <div className="passport-loading">
      <p>{t("Checking this passport on Solana…", "ይህ ፓስፖርት በሶላና እየተጣራ ነው…")}</p>
      <Skeleton label={t("Waiting for live checks", "የቀጥታ ማጣራትን በመጠበቅ ላይ")} />
    </div>
  );
}

export function PassportVerdict({
  report,
  cooperative,
  locale,
}: {
  report: VerificationReport;
  cooperative?: string;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const { verdict } = report;
  const title =
    verdict === "verified"
      ? t(
          `Vouched for by ${cooperative ?? report.proof.issuerWallet}`,
          `ምስክርነት የሰጠው፦ ${cooperative ?? report.proof.issuerWallet}`,
        )
      : verdict === "unavailable"
        ? t("Can't reach Solana right now", "በአሁኑ ጊዜ ሶላናን ማግኘት አልተቻለም")
        : t(
            "Unverified: do not rely on this record",
            "አልተረጋገጠም፤ በዚህ መዝገብ አይተማመኑ",
          );
  return (
    <div className={`passport-verdict verdict-${verdict}`} role="status">
      <Stamp
        locale={locale}
        variant={
          verdict === "verified"
            ? "verified"
            : verdict === "unavailable"
              ? "warning"
              : "failed"
        }
      />
      <strong>{title}</strong>
      {verdict === "unavailable" && (
        <LinkButton href={`/p/${report.address}`} variant="quiet">
          {t("Try again", "እንደገና ሞክር")}
        </LinkButton>
      )}
    </div>
  );
}

const names = {
  asset_on_chain: ["Passport record", "የፓስፖርት መዝገብ"],
  issuer_verified: ["Cooperative identity", "የማኅበሩ ማንነት"],
  story_untampered: ["Published story", "የታተመ ታሪክ"],
  vouch_signature: ["Cooperative signature", "የማኅበሩ ፊርማ"],
} as const;
function Proof({
  id,
  report,
  locale,
}: {
  id: CheckId;
  report: VerificationReport;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const proof = report.proof;
  const title = t(names[id][0], names[id][1]);
  const empty = t("Evidence unavailable", "ማስረጃ አልተገኘም");
  return (
    <ProofDrawer title={title} locale={locale}>
      <div className="stack">
        {id === "asset_on_chain" && (
          <>
            <AddressChip address={report.address} locale={locale} />
            {proof.mintSignature && (
              <a href={explorerTx(proof.mintSignature)}>
                {t("Registration transaction", "የምዝገባ ግብይት")}
              </a>
            )}
          </>
        )}
        {id === "issuer_verified" && (
          <>
            {proof.collectionAddress && (
              <CopyField
                label={t("Collection address", "የስብስብ አድራሻ")}
                value={proof.collectionAddress}
                locale={locale}
              />
            )}
            {proof.issuerWallet ? (
              <AddressChip address={proof.issuerWallet} locale={locale} />
            ) : (
              <p>{empty}</p>
            )}
          </>
        )}
        {id === "story_untampered" && (
          <div className="passport-digests">
            <div>
              <strong>{t("Recorded digest", "የተመዘገበ የጽሑፍ አሻራ")}</strong>
              <code>{proof.storedHash ?? empty}</code>
            </div>
            <div>
              <strong>{t("Recomputed digest", "ዳግመኛ የተሰላ አሻራ")}</strong>
              <code>{proof.computedHash ?? empty}</code>
            </div>
          </div>
        )}
        {id === "vouch_signature" &&
          (proof.vouchSignature ? (
            <CopyField
              label={t("Signature", "ፊርማ")}
              value={proof.vouchSignature}
              locale={locale}
            />
          ) : (
            <p>{empty}</p>
          ))}
        {proof.metadataUri && (
          <a href={proof.metadataUri}>
            {t("Open raw metadata", "ጥሬ መረጃውን ክፈት")}
          </a>
        )}
        <h3>{t("Verify it yourself", "እራስዎ ያረጋግጡ")}</h3>
        <p>
          {t(
            "Open the asset on Devnet. Compare its owner, collection and story digest with the values here.",
            "በዴቭኔት ላይ መዝገቡን ይክፈቱ። ባለቤቱን፣ ስብስቡንና የታሪኩን አሻራ እዚህ ከሚታዩት ጋር ያነጻጽሩ።",
          )}
        </p>
        <a href={explorerAddress(report.address)}>
          {t("View in Solana Explorer", "በሶላና ኤክስፕሎረር ተመልከት")}
        </a>
        <a href={coreExplorer(report.address)}>
          {t("Inspect Core attributes", "የኮር ባሕሪያትን መርምር")}
        </a>
      </div>
    </ProofDrawer>
  );
}

const statuses = {
  pass: ["Passed", "አልፏል"],
  fail: ["Failed", "አላለፈም"],
  warn: ["Check needed", "ማጣራት ያስፈልጋል"],
  unknown: ["Unknown", "አይታወቅም"],
} as const;
export function PassportChecks({
  report,
  locale,
}: {
  report: VerificationReport;
  locale: Locale;
}) {
  const { t } = translator(locale);
  return (
    <section className="passport-section">
      <h2>{t("Checks", "ማጣራቶች")}</h2>
      <ol className="passport-checks">
        {report.checks.map((row) => (
          <li key={row.id}>
            <div className="passport-check-title">
              <h3>{t(names[row.id][0], names[row.id][1])}</h3>
              <StatusPill
                tone={
                  row.status === "pass"
                    ? "success"
                    : row.status === "fail"
                      ? "danger"
                      : row.status === "warn"
                        ? "warning"
                        : "neutral"
                }
              >
                {t(statuses[row.status][0], statuses[row.status][1])}
              </StatusPill>
            </div>
            <p>{row.explanation[locale] ?? row.explanation.en}</p>
            <Proof report={report} id={row.id} locale={locale} />
          </li>
        ))}
      </ol>
    </section>
  );
}
