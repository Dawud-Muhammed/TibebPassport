import { DocumentImage } from "@/components/document-image";
import { translator, type Locale } from "@/lib/i18n";
import type { BilingualText } from "@/lib/domain/types";
import { craftPhotoPath } from "@/lib/domain/craft-photo";

export function localized(text: BilingualText, locale: Locale) {
  return text[locale] ?? text.en;
}

export function CraftImage({
  src,
  title,
  locale,
}: {
  src: string;
  title: string;
  locale: Locale;
}) {
  const { t } = translator(locale);
  const path = craftPhotoPath(src);
  return (
    <figure className="shop-image">
      {path ? (
        <DocumentImage eager src={path} width={900} height={650} alt={title} />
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
