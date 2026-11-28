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
            {t("Cooperative Console", "የማኅበሩ ገጽ")}
          </Link>
          <h1>{t("Craft register", "የእጅ ሥራ መዝገብ")}</h1>
        </div>
        <LinkButton href="/coop/items/new">
          {t("Register a craft", "የእጅ ሥራ መዝግብ")}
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
                {new Date(coop.verifiedSince).toLocaleDateString(locale, {
                  timeZone: "UTC",
                })}
              </time>
            </p>
          </div>
        </section>
      )}
      <section className="coop-register">
        <h2>{t("Registered crafts", "የተመዘገቡ የእጅ ሥራዎች")}</h2>
        {items.length && coop ? (
          <ul>
            {items.map((item) => (
              <li key={item.id}>
                <div>
                  <a href={`/coop/items/${item.id}`}>
                    {item.title[locale] ?? item.title.en}
                  </a>
                  <p>{item.craft[locale] ?? item.craft.en}</p>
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
              "Your first craft will appear here when you start a registration.",
              "ምዝገባውን ሲጀምሩ የመጀመሪያ የእጅ ሥራዎ እዚህ ይታያል።",
            )}
          </p>
        )}
      </section>
    </main>
  );
}
