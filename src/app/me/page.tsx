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
import { walletAddress } from "@/lib/solana/keys";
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
            "This list may be incomplete. We checked the passports and receipts available to Tibeb.",
            "ይህ ዝርዝር ሙሉ ላይሆን ይችላል። ጥበብ ማግኘት የቻለውን ፓስፖርቶችና ደረሰኞች አጣርተናል።",
          )}
        </p>
      )}
      {passports.length ? (
        <ul className="holdings-list">
          {passports.map(({ address, item, verdict, ownershipSource }) => (
            <li key={address}>
              <DocumentImage src={item.image} alt="" width={140} height={140} />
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
              "After a purchase, open My Passports from your receipt to see the passport.",
              "ከግዢ በኋላ ፓስፖርቱን ለማየት ከደረሰኙ ላይ «ፓስፖርቶቼ»ን ይክፈቱ።",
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
  let sharedWallet: string | undefined;
  try {
    sharedWallet = walletAddress("buyer");
  } catch {
    // Personal wallets and manual lookup also work without a shared buyer.
  }
  return (
    <main className="holdings-page stack">
      <header className="stack">
        <h1>{t("passports")}</h1>
        <p>
          {t(
            "Your wallet holds the passports you buy. Choose the wallet you used at checkout.",
            "የገዟቸው ዕቃዎች ፓስፖርቶች በቦርሳዎ ይገኛሉ። ለግዢ የተጠቀሙበትን ቦርሳ ይምረጡ።",
          )}
        </p>
      </header>
      <div className="holdings-tools stack">
        <div className="actions">
          <ConnectHoldingsWallet locale={locale} />
          {sharedWallet && (
            <LinkButton variant="secondary" href={"/me?wallet=" + sharedWallet}>
              {t("Open the shared practice wallet", "የጋራውን የሙከራ ቦርሳ ይክፈቱ")}
            </LinkButton>
          )}
        </div>
        <details open={query.wallet !== undefined && !parsed.success}>
          <summary>
            {t("Look up a wallet by its address", "ቦርሳውን በአድራሻው ይፈልጉ")}
          </summary>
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
        </details>
      </div>
      {parsed.success && (
        <section className="stack">
          <h2>
            {parsed.data === sharedWallet
              ? t(
                  "Passports in the shared practice wallet",
                  "በጋራው የሙከራ ቦርሳ ያሉ ፓስፖርቶች",
                )
              : t("Passports in this wallet", "በዚህ ቦርሳ ያሉ ፓስፖርቶች")}
          </h2>
          <Suspense
            key={parsed.data}
            fallback={
              <Skeleton label={t("Looking up passports", "ፓስፖርቶችን በመፈለግ ላይ")} />
            }
          >
            <Holdings wallet={parsed.data} locale={locale} />
          </Suspense>
        </section>
      )}
    </main>
  );
}
