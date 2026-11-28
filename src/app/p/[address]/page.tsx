import { getCalendar } from "@/lib/i18n/calendar";
import { PassportMaker } from "@/components/passport-maker";
import { Suspense } from "react";
import { DocumentImage } from "@/components/document-image";
import type { Metadata } from "next";
import { PassportShare } from "@/components/passport-actions";
import { PassportProvenance } from "@/components/passport-provenance";
import {
  PassportChecks,
  PassportLoading,
  PassportVerdict,
} from "@/components/passport-verification";
import { TibebBand } from "@/components/tibeb-band";
import { LinkButton, SampleDataBadge } from "@/components/ui";
import { hashStoryDocument } from "@/lib/domain/canonical";
import { passportRecord } from "@/lib/domain/catalog";
import { addressSchema } from "@/lib/domain/schemas";
import type { BilingualText, VerificationReport } from "@/lib/domain/types";
import { getPublicEnv } from "@/lib/env-public";
import { honestClaims, translator, type Locale } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { verifyPassport } from "@/lib/solana/verify";
import { getStore } from "@/lib/store";
import "./passport.css";

type Props = { params: Promise<{ address: string }> };
type RecordData = NonNullable<Awaited<ReturnType<typeof passportRecord>>>;

function local(text: BilingualText, locale: Locale) {
  return text[locale] ?? text.en;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { address } = await params;
  const { t, locale } = await getT();
  const record = await passportRecord(address).catch(() => null);
  const title = record
    ? local(record.item.title, locale)
    : t("Craft passport", "የእጅ ሥራ ፓስፖርት");
  return {
    title: title + " · Tibeb Passport",
    description: t(
      "Read the maker’s story and check the cooperative’s signature.",
      "የባለሙያውን ታሪክ ያንብቡ፣ የማኅበሩንም ፊርማ ያረጋግጡ።",
    ),
  };
}
async function Banner({
  verification,
  cooperative,
  locale,
}: {
  verification: Promise<VerificationReport>;
  cooperative?: string;
  locale: Locale;
}) {
  return (
    <PassportVerdict
      report={await verification}
      cooperative={cooperative}
      locale={locale}
    />
  );
}
async function Evidence({
  verification,
  record,
  locale,
}: {
  verification: Promise<VerificationReport>;
  record: RecordData | null;
  locale: Locale;
}) {
  const { formatDate } = await getCalendar(locale);
  const report = await verification;
  const { t } = translator(locale);
  const issuerConfirmed =
    report.checks.find((c) => c.id === "issuer_verified")?.status === "pass";
  const registry =
    record && issuerConfirmed
      ? await getStore()
          .get("cooperatives", record.item.cooperativeId)
          .catch(() => null)
      : null;
  const confirmed =
    registry?.wallet === report.proof.issuerWallet && !!registry;
  const coop = record?.document.tibeb.cooperative;
  const archive =
    record?.item.id.startsWith("unit-") && report.verdict === "verified"
      ? await (
          await import("@/lib/marketplace/products")
        ).publicArchive(record.item.id, record.item.cooperativeId)
      : null;
  const available =
    report.verdict === "verified" &&
    !!record?.item.listed &&
    report.owner === report.proof.issuerWallet;
  return (
    <>
      {coop && (
        <section className="passport-section passport-issuer">
          <div>
            <p className="passport-field">
              {confirmed && report.verdict === "verified"
                ? t("Vouched for by", "ምስክርነት የሰጠው")
                : t("Named cooperative", "በሰነዱ የተጠቀሰ ማኅበር")}
            </p>
            <h2>{local(coop.name, locale)}</h2>
            <p>{local(coop.region, locale)}</p>
          </div>
          {confirmed && (
            <p>
              {t("Verified by", "ያረጋገጠው")}{" "}
              <strong>{registry.verifiedBy}</strong>
              <br />
              {t("Verified since", "ከዚህ ቀን ጀምሮ የተረጋገጠ")}{" "}
              <time dateTime={registry.verifiedSince}>
                {formatDate(registry.verifiedSince)}
              </time>
            </p>
          )}
        </section>
      )}
      <PassportChecks report={report} locale={locale} />
      {archive && (
        <details className="passport-section">
          <summary>{t("Permanent story copy", "የታሪኩ ቋሚ ቅጂ")}</summary>
          <a href={"https://arweave.net/" + archive}>
            {t("Read the archived signed story", "የተመዘገበውን የተፈረመ ታሪክ ያንብቡ")}
          </a>
        </details>
      )}
      <Suspense fallback={<PassportLoading locale={locale} />}>
        <PassportProvenance locale={locale} report={report} />
      </Suspense>
      <section className="passport-section">
        <h2>
          {t(
            "What this proves / What it can’t prove",
            "የሚያረጋግጠውና ማረጋገጥ የማይችለው",
          )}
        </h2>
        <p>{honestClaims[locale]}</p>
      </section>
      <div className="passport-section passport-end">
        <a href={`/report/${report.address}`}>
          {t("Report this passport", "ይህን ፓስፖርት ሪፖርት ያድርጉ")}
        </a>
        <a href={`/verify/${report.address}`}>
          {t("Share verification badge", "የማረጋገጫ ምልክት ያጋሩ")}
        </a>
        {available && record ? (
          <LinkButton href={`/shop/${record.item.id}`}>
            {t("Buy this craft", "ይህን ዕቃ ይግዙ")}
          </LinkButton>
        ) : (
          !record && (
            <LinkButton href="/scan">
              {t("Scan another tag", "ሌላ መለያ ቃኝ")}
            </LinkButton>
          )
        )}
        <PassportShare
          title={
            record
              ? local(record.item.title, locale)
              : t("Craft passport", "የእጅ ሥራ ፓስፖርት")
          }
          url={getPublicEnv().NEXT_PUBLIC_APP_URL + "/p/" + report.address}
          locale={locale}
        />
      </div>
    </>
  );
}

export default async function PassportPage({ params }: Props) {
  const { address } = await params;
  const { t, locale } = await getT();
  if (!addressSchema.safeParse(address).success)
    return (
      <main className="passport-main">
        <article className="passport-sheet">
          <div className="passport-section">
            <h1>
              {t(
                "This passport link is incorrect",
                "የዚህ ፓስፖርት አገናኝ ትክክል አይደለም",
              )}
            </h1>
            <p>
              {t(
                "Scan the craft’s tag again or paste the full passport link on the scan page.",
                "የዕቃውን መለያ እንደገና ይቃኙ ወይም ሙሉውን የፓስፖርት አገናኝ በመቃኛ ገጹ ላይ ይለጥፉ።",
              )}
            </p>
            <LinkButton href="/scan">{t("Scan a tag", "መለያ ቃኝ")}</LinkButton>
          </div>
        </article>
      </main>
    );
  const verification = verifyPassport(address);
  const record = await passportRecord(address).catch(() => null);
  const frozen = record?.document.tibeb;
  const seed = record ? hashStoryDocument(record.document) : address;
  const facts = frozen
    ? [
        [t("Craft", "የእጅ ሥራ"), local(frozen.craft.craft, locale)],
        [t("Materials", "ግብዓቶች"), local(frozen.craft.materials, locale)],
        [t("Hours to make", "የሥራ ሰዓት"), String(frozen.craft.hoursToMake)],
        [t("Region", "ክልል"), local(frozen.maker.region, locale)],
      ]
    : [];
  return (
    <main className="passport-main">
      <article className="passport-sheet">
        <TibebBand seed={seed} size="edge" />
        <Suspense fallback={<PassportLoading locale={locale} />}>
          <Banner
            verification={verification}
            cooperative={
              frozen ? local(frozen.cooperative.name, locale) : undefined
            }
            locale={locale}
          />
        </Suspense>
        {record && frozen ? (
          <>
            <header className="passport-opening">
              <div className="passport-description">
                {frozen.sampleData && <SampleDataBadge locale={locale} />}
                <h1>{local(frozen.craft.title, locale)}</h1>
                <dl className="passport-facts">
                  {facts.map(([name, value]) => (
                    <div key={name}>
                      <dt>{name}</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
              <figure className="passport-image">
                <DocumentImage
                  src={new URL(record.document.image).pathname}
                  width={900}
                  height={650}
                  eager
                  alt={local(frozen.craft.title, locale)}
                />
              </figure>
            </header>
            <PassportMaker
              maker={frozen.maker}
              story={frozen.story}
              locale={locale}
            />
          </>
        ) : (
          <div className="passport-section">
            <h1>{t("Maker’s story unavailable", "የሠሪው ታሪክ አልተገኘም")}</h1>
            <p>
              {t(
                "We couldn’t find a maker’s story for this passport. Check the results below or scan the craft’s tag again.",
                "ለዚህ ፓስፖርት የሠሪውን ታሪክ ማግኘት አልተቻለም። ከታች ያሉትን ውጤቶች ይመልከቱ ወይም የዕቃውን መለያ እንደገና ይቃኙ።",
              )}
            </p>
          </div>
        )}
        <Suspense fallback={<PassportLoading locale={locale} />}>
          <Evidence
            verification={verification}
            record={record}
            locale={locale}
          />
        </Suspense>
        <footer className="passport-strip">
          <span>{t("Passport address", "የፓስፖርት አድራሻ")}</span>
          <code>{address}</code>
        </footer>
        <TibebBand seed={seed} size="hairline" />
      </article>
    </main>
  );
}
