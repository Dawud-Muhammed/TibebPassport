import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { community } from "@/lib/community/state";
import { changeSaved, submitReview } from "@/lib/community/actions";
import { hasBoughtDelivered } from "@/lib/commerce/inventory";
import { translator, type Locale } from "@/lib/i18n";
import "@/app/shop/gallery.css";

export async function ProductCommunity({
  itemId,
  locale,
  practice = false,
}: {
  itemId: string;
  locale: Locale;
  practice?: boolean;
}) {
  const { t } = translator(locale);
  const [s, user] = await Promise.all([
    community().catch(() => null),
    currentMarketplaceUser(),
  ]);
  if (!s)
    return (
      <p>
        {t(
          "Saved crafts and reviews could not be loaded.",
          "የተቀመጡ ዕቃዎችና አስተያየቶች ሊጫኑ አልቻሉም።",
        )}
      </p>
    );
  const key = (practice ? "practice/" : "product/") + itemId;
  const saved = user && s.saved[user.id]?.includes(key);
  const verified =
    !practice && user && (await hasBoughtDelivered(user.id, itemId));
  const own =
    user && s.reviews.find((r) => r.item === itemId && r.buyer === user.id);
  const reviews = s.reviews.filter(
    (r) => r.item === itemId && r.status === "published",
  );
  return (
    <section className="community-block">
      {user ? (
        <form action={changeSaved}>
          <input type="hidden" name="key" value={key} />
          <button
            className="tp-button tp-secondary"
            name="save"
            value={saved ? "no" : "yes"}
          >
            {saved
              ? t("Remove from saved crafts", "ከተቀመጡት አስወግድ")
              : t("Save this craft", "ዕቃውን አስቀምጥ")}
          </button>
        </form>
      ) : (
        <a href={"/account?next=" + (practice ? "/shop/" : "/products/") + encodeURIComponent(itemId)}>
          {t("Sign in to save this craft", "ዕቃውን ለማስቀመጥ ይግቡ")}
        </a>
      )}
      {!practice && (
        <>
          <h2>{t("Buyer reviews", "የገዢዎች አስተያየት")}</h2>
          {!reviews.length && (
            <p>{t("No published reviews yet.", "እስካሁን የታተመ አስተያየት የለም።")}</p>
          )}
          {reviews.map((r) => (
            <blockquote key={r.id}>
              <strong>
                {r.rating}/5 · {t("Verified buyer", "የተረጋገጠ ገዢ")}
              </strong>
              <p>{r.text}</p>
            </blockquote>
          ))}
          {verified && (
            <form className="community-form" action={submitReview}>
              <input type="hidden" name="item" value={itemId} />
              <label>
                {t("Rating", "ደረጃ")}
                <select name="rating" defaultValue={own?.rating ?? 5}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label>
                {t("Your review", "አስተያየትዎ")}
                <textarea
                  name="review"
                  required
                  maxLength={1000}
                  defaultValue={own?.text}
                />
              </label>
              <button className="tp-button tp-secondary">
                {t("Submit for review", "ለግምገማ አስገባ")}
              </button>
              {own?.status === "pending" && (
                <p role="status">
                  {t(
                    "Your review is waiting for moderation.",
                    "አስተያየትዎ ግምገማ በመጠበቅ ላይ ነው።",
                  )}
                </p>
              )}
            </form>
          )}
        </>
      )}
    </section>
  );
}
