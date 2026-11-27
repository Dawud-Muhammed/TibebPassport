import { Suspense } from "react";
import Image from "next/image";
import type { Metadata } from "next";
import { PassportShare, PassportStory } from "@/components/passport-actions";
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
                {new Date(registry.verifiedSince).toLocaleDateString(locale, {
                  timeZone: "UTC",
                })}
              </time>
            </p>
          )}
        </section>
      )}
      <PassportChecks report={report} locale={locale} />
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
        {available && record ? (
          <LinkButton href={`/shop/${record.item.id}`}>
            {t("Buy this scarf", "ይህን ሻርፕ ይግዙ")}
          </LinkButton>
        ) : report.owner ? (
          <strong>
            {t("Held by", "ባለቤቱ")}{" "}
            <code>
              {report.owner.slice(0, 6)}…{report.owner.slice(-5)}
            </code>
          </strong>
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
            <h1>{t("Invalid passport address", "ልክ ያልሆነ የፓስፖርት አድራሻ")}</h1>
            <p>
              {t(
                "Scan the hang tag again or paste the complete passport address.",
                "የዕቃውን መለያ እንደገና ይቃኙ ወይም ሙሉውን የፓስፖርት አድራሻ ያስገቡ።",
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
                <Image
                  src={new URL(record.document.image).pathname}
                  width={900}
                  height={650}
                  loading="eager"
                  unoptimized
                  alt={local(frozen.craft.title, locale)}
                />
              </figure>
            </header>
            <section className="passport-section passport-maker">
              <div>
                <p className="passport-field">{t("Made by", "የሠራው")}</p>
                <h2>{local(frozen.maker.firstName, locale)}</h2>
                <p>
                  {t(
                    `${frozen.maker.practiceYears} years of practice`,
                    `${frozen.maker.practiceYears} ዓመት ልምድ`,
                  )}
                </p>
              </div>
              <div>
                <PassportStory locale={locale} story={frozen.story} />
                <p className="passport-consent">
                  {t("Shared with the maker’s consent", "በሙያተኛው ፈቃድ የተጋራ")}
                </p>
              </div>
            </section>
          </>
        ) : (
          <div className="passport-section">
            <h1>{t("Passport lookup", "የፓስፖርት ፍለጋ")}</h1>
            <p>
              {t(
                "No maker story is filed here for this address. Review the live checks or scan the hang tag again.",
                "በዚህ አድራሻ የባለሙያ ታሪክ እዚህ አልተመዘገበም። የቀጥታ ማጣራቶቹን ይመልከቱ ወይም መለያውን እንደገና ይቃኙ።",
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
