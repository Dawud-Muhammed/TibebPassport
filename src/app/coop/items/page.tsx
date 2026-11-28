import {getCalendar} from "@/lib/i18n/calendar";
import { DocumentImage } from "@/components/document-image";
import { craftPhotoPath } from "@/lib/domain/craft-photo";
import Link from "next/link";
import { Suspense } from "react";
import { CoopStatus } from "@/components/coop-status";
import { TibebBand } from "@/components/tibeb-band";
import { LinkButton, SampleDataBadge, Skeleton } from "@/components/ui";
import { consoleCooperative, consoleStatus } from "@/lib/domain/console";
import type { CraftItem, Cooperative } from "@/lib/domain/types";
import { translator, type Locale } from "@/lib/i18n";
import { getT } from "@/lib/i18n/server";
import { getStore } from "@/lib/store";

async function ItemStatus({
  item,
  coop,
  locale,
}: {
  item: CraftItem;
  coop: Cooperative;
  locale: Locale;
}) {
  return (
    <CoopStatus status={await consoleStatus(item, coop)} locale={locale} />
  );
}
export default async function ItemsDashboard() {
  const [{ t, locale }, coop] = await Promise.all([
    getT(),
    consoleCooperative(),
  ]);
  const {formatDate}=await getCalendar(locale);
  const items = coop
    ? (await getStore().list("items")).filter(
        (row) => row.cooperativeId === coop.id,
      )
    : [];
  return (
    <main className="coop-main">
      <div className="coop-title">
        <div>
          <Link prefetch={false} className="coop-back" href="/coop">
            {t("For makers", "ለባለሙያዎች")}
          </Link>
          <h1>{t("Our crafts", "የማኅበሩ ሥራዎች")}</h1>
        </div>
        <LinkButton href="/coop/items/new">
          {t("Create a passport", "ፓስፖርት ይፍጠሩ")}
        </LinkButton>
      </div>
      {coop && (
        <section className="coop-card">
          <TibebBand seed={coop.wallet} size="hairline" />
          <div className="coop-card-inner">
            <div>
              {coop.sampleData && <SampleDataBadge locale={locale} />}
              <h2>{coop.name[locale] ?? coop.name.en}</h2>
              <p>{coop.region[locale] ?? coop.region.en}</p>
            </div>
            <p>
              {t("Verified by", "ያረጋገጠው")} <strong>{coop.verifiedBy}</strong>
              <br />
              <time dateTime={coop.verifiedSince}>
                {formatDate(coop.verifiedSince)}
              </time>
            </p>
          </div>
        </section>
      )}
      <section className="coop-register">
        <h2>{t("Crafts and drafts", "ሥራዎችና ረቂቆች")}</h2>
        {items.length && coop ? (
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <div className="coop-item-summary">
                  {craftPhotoPath(item.image) && (
                    <DocumentImage
                      src={craftPhotoPath(item.image)!}
                      width={96}
                      height={96}
                      alt=""
                    />
                  )}
                  <div>
                    <a href={`/coop/items/${item.id}`}>
                      {item.title[locale] ?? item.title.en}
                    </a>
                    <p>{item.craft[locale] ?? item.craft.en}</p>
                  </div>
                </div>
                <span className="coop-price">
                  {new Intl.NumberFormat(locale, {
                    style: "currency",
                    currency: "ETB",
                  }).format(item.priceEtb)}
                </span>
                {item.sampleData && <SampleDataBadge locale={locale} />}
                <Suspense
                  fallback={
                    <Skeleton
                      label={translator(locale).t(
                        "Checking current holder",
                        "የአሁኑን ባለቤት እያጣራ",
                      )}
                    />
                  }
                >
                  <ItemStatus item={item} coop={coop} locale={locale} />
                </Suspense>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            {t(
              "Choose “Create a passport” to add your first craft.",
              "የመጀመሪያውን ሥራ ለማከል «ፓስፖርት ይፍጠሩ» ይምረጡ።",
            )}
          </p>
        )}
      </section>
    </main>
  );
}
