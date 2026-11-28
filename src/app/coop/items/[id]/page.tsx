import { DocumentImage } from "@/components/document-image";
import { craftPhotoPath } from "@/lib/domain/craft-photo";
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
            "Return to your cooperative’s list and choose the craft you want.",
            "ሥራውን ለማግኘት የማኅበርዎን መዝገብ ይክፈቱ።",
          )}
        </p>
        <LinkButton href="/coop/items">
          {t("View our crafts", "የማኅበሩን ሥራዎች ይመልከቱ")}
        </LinkButton>
      </main>
    );
  const { item, cooperative, maker } = record;
  const status = await consoleStatus(item, cooperative);
  const recorded = Boolean(item.assetAddress && status !== "unknown");
  return (
    <main className="coop-main">
      <Link prefetch={false} className="coop-back" href="/coop/items">
        {t("Our crafts", "የማኅበሩ ሥራዎች")}
      </Link>
      <div className="coop-title">
        <h1>{item.title[locale] ?? item.title.en}</h1>
        <CoopStatus locale={locale} status={status} />
      </div>
      <section className="coop-details">
        {craftPhotoPath(item.image) && (
          <DocumentImage
            className="coop-item-photo"
            src={craftPhotoPath(item.image)!}
            alt={item.title[locale] ?? item.title.en}
            width={768}
            height={520}
            eager
          />
        )}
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
        <h2>{t("Passport and craft tag", "ፓስፖርትና የዕቃ መለያ")}</h2>
        {status === "draft" && (
          <p>
            {t(
              "This craft is still a draft. Its passport and printable tag are not ready yet.",
              "ይህ የእጅ ሥራ ገና ረቂቅ ነው። ፓስፖርቱና የሚታተመው መለያ ገና አልተዘጋጁም።",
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
              {t("View and print tag", "መለያውን ይመልከቱና ያትሙ")}
            </LinkButton>
          )}
          {status === "draft" && (
            <LinkButton href="/coop/items/new">
              {t("Open the passport form", "የፓስፖርት ቅጹን ይክፈቱ")}
            </LinkButton>
          )}
        </div>
        {item.assetAddress && (
          <details className="coop-record">
            <summary>{t("Passport record", "የፓስፖርት መዝገብ")}</summary>
            <p>{t("Passport number", "የፓስፖርት ቁጥር")}</p>
            <AddressChip address={item.assetAddress} locale={locale} />
            {item.mintSignature && (
              <a className="coop-back" href={explorerTx(item.mintSignature)}>
                {t("View the public record", "ይፋዊውን መዝገብ ይመልከቱ")}
              </a>
            )}
          </details>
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
