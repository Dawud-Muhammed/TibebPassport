import { DocumentImage } from "@/components/document-image";
import { translator, type Locale } from "@/lib/i18n";
import type { BilingualText, CraftItem } from "@/lib/domain/types";

export function localized(text: BilingualText, locale: Locale) {
  return text[locale] ?? text.en;
}

export function CraftImage({
  item,
  locale,
}: {
  item: CraftItem;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const path = new URL(item.image, "https://tibeb.invalid").pathname;
  return (
    <figure className="shop-image">
      {/^\/(?:demo|api\/media)\/[\w.-]+$/.test(path) ? (
        <DocumentImage
          eager
          src={path}
          width={900}
          height={650}
          alt={localized(item.title, locale)}
        />
      ) : (
        <span>{t("Photo unavailable", "ምስል አልተገኘም")}</span>
      )}
    </figure>
  );
}

export function Price({ etb, locale }: { etb: number; locale: Locale }) {
  const { t } = translator(locale);
  return (
    <span className="shop-price">
      {etb.toLocaleString(locale)} <small>{t("birr", "ብር")}</small>
    </span>
  );
}
