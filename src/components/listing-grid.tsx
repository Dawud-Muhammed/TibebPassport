import { DocumentImage } from "./document-image";
import { categoryLabel, type Listing } from "@/lib/community/catalog";
import { craftPhotoPath } from "@/lib/domain/craft-photo";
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
      {rows.map((row, index) => {
        const photo = craftPhotoPath(row.image);
        return (
          <article key={row.key} className="gallery-card">
            <a href={row.href}>
              <div className="gallery-image">
                {photo ? (
                  <DocumentImage
                    width={900}
                    height={650}
                    src={photo}
                    eager={index === 0}
                    alt=""
                  />
                ) : (
                  <span>{t("Photo unavailable", "ምስል አልተገኘም")}</span>
                )}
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
                <div className="gallery-status">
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
              </div>
            </a>
          </article>
        );
      })}
    </div>
  );
}
