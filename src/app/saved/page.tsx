import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { community } from "@/lib/community/state";
import { directory } from "@/lib/community/catalog";
import { ListingGrid } from "@/components/listing-grid";
import { changeSaved } from "@/lib/community/actions";
export default async function Saved() {
  const { locale, t } = await getT();
  const user = await currentMarketplaceUser();
  const saved = user ? ((await community()).saved[user.id] ?? []) : [];
  const { listings } = saved.length
    ? await directory(locale)
    : { listings: [] };
  const rows = listings.filter((r) => saved.includes(r.key));
  const missing = saved.filter((k) => !rows.some((r) => r.key === k));
  return (
    <main className="community-page">
      <h1>{t("Saved crafts", "የተቀመጡ ዕቃዎች")}</h1>
      {!user ? (
        <Link prefetch={false} className="tp-button tp-primary" href="/account?next=/saved">
          {t("Sign in", "ይግቡ")}
        </Link>
      ) : !saved.length ? (
        <p>
          {t(
            "Open a craft in the shop and choose Save this craft.",
            "በገበያው ዕቃ ከፍተው «ዕቃውን አስቀምጥ» ይምረጡ።",
          )}
        </p>
      ) : (
        <ListingGrid rows={rows} locale={locale} />
      )}
      {missing.map((k) => (
        <form key={k} action={changeSaved}>
          <input type="hidden" name="key" value={k} />
          <p>
            {t(
              "This saved craft is currently unavailable.",
              "ይህ የተቀመጠ ዕቃ አሁን አይገኝም።",
            )}
          </p>
          <button className="tp-button tp-secondary">
            {t("Remove", "አስወግድ")}
          </button>
        </form>
      ))}
      <Link prefetch={false} className="tp-button tp-secondary" href="/shop">
        {t("shop")}
      </Link>
    </main>
  );
}
