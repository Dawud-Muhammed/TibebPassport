import { DocumentImage } from "./document-image";
import { categoryLabel, type Listing } from "@/lib/community/catalog";
import { translator, type Locale } from "@/lib/i18n";
import { SampleDataBadge } from "./ui";
import "@/app/shop/gallery.css";

export function ListingGrid({
  rows,
  locale,
}: {
  rows: Listing[];
  locale: Locale;
}) {
  const { t } = translator(locale);
  return (
    <div className="listing-grid">
      {rows.map((row) => (
        <article key={row.key} className="gallery-card">
          <a href={row.href}>
            <div className="gallery-image">
              <DocumentImage
                width={900}
                height={650}
                src={new URL(row.image, "https://tibeb.invalid").pathname}
                alt=""
              />
            </div>
            <div className="gallery-caption">
              <div className="gallery-meta">
                <span>{categoryLabel(row.category, locale)}</span>
                {row.sample && <SampleDataBadge locale={locale} />}
              </div>
              <h2>{row.title}</h2>
              {row.makerName && (
                <p>
                  {row.makerName}
                  {row.region && " · " + row.region}
                </p>
              )}
              <p className="gallery-materials">{row.materials}</p>
              <div className="gallery-price">
                <strong>
                  {row.price.toLocaleString(locale)} {t("birr", "ብር")}
                </strong>
                <span aria-hidden="true">↗</span>
              </div>
              {row.practice && (
                <small>{t("Practice purchase", "የሙከራ ግዢ")}</small>
              )}
              {row.availabilityUnknown && (
                <small>
                  {t("Availability unavailable", "መኖሩን ማጣራት አልተቻለም")}
                </small>
              )}
              {row.soldOut && <small>{t("Sold out", "አልቋል")}</small>}
            </div>
          </a>
        </article>
      ))}
    </div>
  );
}
