import { DocumentImage } from "@/components/document-image";
import { Suspense } from "react";
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  LinkButton,
  SampleDataBadge,
  Skeleton,
  StatusPill,
} from "@/components/ui";
import { addressSchema } from "@/lib/domain/schemas";
import { translator, type Locale } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { ownedPassports } from "@/lib/solana/holdings";
import { ConnectHoldingsWallet } from "./connect";
import "./me.css";

export async function generateMetadata() {
  const { t } = await getT();
  return { title: t("My Passports · Tibeb Passport", "ፓስፖርቶቼ · ጥበብ ፓስፖርት") };
}

async function Holdings({
  wallet,
  locale,
}: {
  wallet: string;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const holdings = await ownedPassports(wallet).catch(() => null);
  if (!holdings)
    return (
      <ErrorState
        title={t("Your passports could not be loaded", "ፓስፖርቶችዎን ማሳየት አልተቻለም")}
      >
        <LinkButton href={"/me?wallet=" + wallet} variant="secondary">
          {t("Try again", "እንደገና ይሞክሩ")}
        </LinkButton>
      </ErrorState>
    );
  const { passports, source } = holdings;
  return (
    <section
      className="stack holdings-results"
      aria-label={t("Passports for this wallet", "የዚህ ቦርሳ ፓስፖርቶች")}
    >
      {source !== "chain" && (
        <p role="status" className="holdings-notice">
          {t(
            "Solana’s full wallet lookup is unavailable. We checked individual passport records and saved purchase receipts.",
            "የሶላና ሙሉ የቦርሳ ፍለጋ አሁን አይገኝም። የፓስፖርት መዛግብትንና የተቀመጡ የግዢ ደረሰኞችን አጣርተናል።",
          )}
        </p>
      )}
      {passports.length ? (
        <ul className="holdings-list">
          {passports.map(({ address, item, verdict, ownershipSource }) => (
            <li key={address}>
              <DocumentImage
                src={item.image}
                alt=""
                width={140}
                height={140}
              />
              <div className="stack">
                {item.sampleData && <SampleDataBadge locale={locale} />}
                <h2>
                  <a href={"/p/" + address}>
                    {item.title[locale] ?? item.title.en}
                  </a>
                </h2>
                <p>{item.craft[locale] ?? item.craft.en}</p>
                <div>
                  <StatusPill
                    tone={
                      verdict === "verified"
                        ? "success"
                        : verdict === "unverified"
                          ? "danger"
                          : "warning"
                    }
                  >
                    {verdict === "verified"
                      ? t("Verified", "የተረጋገጠ")
                      : verdict === "unverified"
                        ? t("Unverified", "ያልተረጋገጠ")
                        : t("Verification unavailable", "ማረጋገጫ አይገኝም")}
                  </StatusPill>
                </div>
                {ownershipSource === "asset" && (
                  <p>
                    {t(
                      "Current holder confirmed on Solana.",
                      "የአሁኑ ባለቤት በሶላና ተረጋግጧል።",
                    )}
                  </p>
                )}
                {ownershipSource === "receipt" && (
                  <p>
                    {t(
                      "The receipt records a purchase. The current holder could not be checked.",
                      "ደረሰኙ ግዢውን ያሳያል። የአሁኑን ባለቤት ማጣራት አልተቻለም።",
                    )}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title={
            source === "chain"
              ? t("No passports here yet", "እዚህ ገና ፓስፖርቶች የሉም")
              : t("No matching passports found", "ተዛማጅ ፓስፖርቶች አልተገኙም")
          }
        >
          <p>
            {t(
              "When you buy a craft through Tibeb, its digital passport travels with it.",
              "በጥበብ በኩል የእጅ ሥራ ሲገዙ ዲጂታል ፓስፖርቱም አብሮ ይተላለፋል።",
            )}
          </p>
          <LinkButton href="/shop" variant="secondary">
            {t("Visit the shop", "ወደ ገበያው ይሂዱ")}
          </LinkButton>
        </EmptyState>
      )}
    </section>
  );
}

export default async function MyPassportsPage({
  searchParams,
}: {
  searchParams: Promise<{ wallet?: string | string[] }>;
}) {
  const [{ t, locale }, query] = await Promise.all([getT(), searchParams]);
  const wallet = typeof query.wallet === "string" ? query.wallet.trim() : "";
  const parsed = addressSchema.safeParse(wallet);
  return (
    <main className="holdings-page stack">
      <header className="stack">
        <h1>{t("passports")}</h1>
        <p>
          {t(
            "Connect your wallet or enter its public address to see the craft passports it holds.",
            "በቦርሳዎ ያሉትን የእጅ ሥራ ፓስፖርቶች ለማየት ቦርሳዎን ያገናኙ ወይም ይፋዊ አድራሻውን ያስገቡ።",
          )}
        </p>
      </header>
      <div className="holdings-tools stack">
        <ConnectHoldingsWallet locale={locale} />
        <form className="holdings-form" method="get" action="/me">
          <Input
            key={wallet}
            id="wallet"
            name="wallet"
            label={t("Public wallet address", "የቦርሳው ይፋዊ አድራሻ")}
            className="mono"
            defaultValue={wallet.slice(0, 44)}
            maxLength={44}
            autoCapitalize="none"
            spellCheck={false}
            required
            error={
              query.wallet !== undefined && !parsed.success
                ? t(
                    "Enter a valid Solana wallet address.",
                    "ትክክለኛ የሶላና ቦርሳ አድራሻ ያስገቡ።",
                  )
                : undefined
            }
          />
          <Button type="submit" variant="secondary">
            {t("Find passports", "ፓስፖርቶችን ፈልግ")}
          </Button>
        </form>
      </div>
      {parsed.success && (
        <Suspense
          key={parsed.data}
          fallback={
            <Skeleton label={t("Looking up passports", "ፓስፖርቶችን በመፈለግ ላይ")} />
          }
        >
          <Holdings wallet={parsed.data} locale={locale} />
        </Suspense>
      )}
    </main>
  );
}
