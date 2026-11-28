import Link from "next/link";
import { ListingControl } from "@/components/coop-actions";
import { CoopStatus } from "@/components/coop-status";
import { AddressChip } from "@/components/controls";
import { LinkButton, SampleDataBadge } from "@/components/ui";
import { getConsoleItem, consoleStatus } from "@/lib/domain/console";
import { getServerEnv } from "@/lib/env";
import { getT } from "@/lib/i18n/server";
import { explorerTx } from "@/lib/solana/explorer";

export default async function ConsoleItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, { locale, t }] = await Promise.all([params, getT()]);
  const record = await getConsoleItem(id);
  if (!record)
    return (
      <main className="coop-main">
        <h1>{t("Craft not found", "የእጅ ሥራው አልተገኘም")}</h1>
        <p>
          {t(
            "Open your cooperative’s register to find the item.",
            "ሥራውን ለማግኘት የማኅበርዎን መዝገብ ይክፈቱ።",
          )}
        </p>
        <LinkButton href="/coop/items">
          {t("Open register", "መዝገቡን ክፈት")}
        </LinkButton>
      </main>
    );
  const { item, cooperative, maker } = record;
  const status = await consoleStatus(item, cooperative);
  const recorded = Boolean(item.assetAddress && status !== "unknown");
  return (
    <main className="coop-main">
      <Link prefetch={false} className="coop-back" href="/coop/items">
        {t("Craft register", "የእጅ ሥራ መዝገብ")}
      </Link>
      <div className="coop-title">
        <h1>{item.title[locale] ?? item.title.en}</h1>
        <CoopStatus locale={locale} status={status} />
      </div>
      <section className="coop-details">
        {item.sampleData && <SampleDataBadge locale={locale} />}
        <dl>
          {[
            [
              t("Made by", "የሠራው"),
              maker?.firstName[locale] ?? maker?.firstName.en ?? item.makerId,
            ],
            [
              t("Cooperative", "ማኅበር"),
              cooperative.name[locale] ?? cooperative.name.en,
            ],
            [
              t("Materials", "ግብዓቶች"),
              item.materials[locale] ?? item.materials.en,
            ],
            [t("Hours to make", "የሥራ ሰዓት"), String(item.hoursToMake)],
            [
              t("Price", "ዋጋ"),
              new Intl.NumberFormat(locale, {
                style: "currency",
                currency: "ETB",
              }).format(item.priceEtb),
            ],
          ].map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <h2>{t("Maker’s story", "የባለሙያው ታሪክ")}</h2>
        <p>{item.story[locale] ?? item.story.en}</p>
      </section>
      <section className="coop-details">
        <h2>{t("Passport and hang tag", "ፓስፖርትና መለያ")}</h2>
        {status === "draft" && (
          <p>
            {t(
              "This draft has no confirmed Devnet registration. Reopen the saved form in the browser where you started it to retry.",
              "ይህ ረቂቅ በዴቭኔት ላይ የተረጋገጠ ምዝገባ የለውም። የተቀመጠውን ቅጽ በጀመሩበት አሳሽ እንደገና ይክፈቱና ይሞክሩ።",
            )}
          </p>
        )}
        {status === "unknown" && (
          <p>
            {t(
              "The current holder could not be confirmed. Refresh this page to check again.",
              "የአሁኑን ባለቤት ማረጋገጥ አልተቻለም። ገጹን ያድሱና እንደገና ያጣሩ።",
            )}
          </p>
        )}
        <div className="actions">
          {item.assetAddress && (
            <LinkButton href={`/p/${item.assetAddress}`}>
              {t("Open passport", "ፓስፖርቱን ክፈት")}
            </LinkButton>
          )}
          {recorded && (
            <LinkButton href={`/coop/items/${item.id}/tag`} variant="secondary">
              {t("Open hang tag", "መለያውን ክፈት")}
            </LinkButton>
          )}
          {status === "draft" && (
            <LinkButton href="/coop/items/new">
              {t("Open registration form", "የምዝገባ ቅጽ ክፈት")}
            </LinkButton>
          )}
        </div>
        {item.mintSignature && (
          <a className="coop-back" href={explorerTx(item.mintSignature)}>
            {t("View registration transaction", "የምዝገባውን ግብይት ተመልከት")}
          </a>
        )}
        {item.assetAddress && (
          <AddressChip address={item.assetAddress} locale={locale} />
        )}
      </section>
      {(status === "recorded" || item.listed) &&
        getServerEnv().COOP_SECRET_KEY && (
          <section className="coop-details">
            <h2>{t("Shop listing", "የገበያ ምዝገባ")}</h2>
            <ListingControl id={item.id} listed={item.listed} locale={locale} />
          </section>
        )}
    </main>
  );
}
