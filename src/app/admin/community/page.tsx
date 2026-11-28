import { accountEntryPath } from "@/lib/identity/model";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { community } from "@/lib/community/state";
import { moderate, editStory } from "@/lib/community/actions";
import "@/app/shop/gallery.css";
export default async function CommunityAdmin() {
  const user = await currentMarketplaceUser();
  if (!user) redirect(accountEntryPath("login", "/admin/community"));
  if (!["admin", "support", "verifier"].includes(user.role))
    redirect("/account");
  const { t, locale } = await getT();
  const s = await community();
  return (
    <main className="community-page">
      <a className="tp-button tp-quiet" href="/admin">
        ← {t("Administration", "አስተዳደር")}
      </a>
      <h1>{t("Stories and reports", "ታሪኮችና ሪፖርቶች")}</h1>
      <h2>{t("Passport reports", "የፓስፖርት ሪፖርቶች")}</h2>
      {!s.reports.some((r) => !r.closed) && (
        <p>{t("No open reports.", "ክፍት ሪፖርት የለም።")}</p>
      )}
      {s.reports
        .filter((r) => !r.closed)
        .map((r) => (
          <article key={r.id} className="community-block">
            <a href={"/p/" + r.address}>{r.address}</a>
            <strong>{r.reason}</strong>
            <p>{r.text}</p>
            <form className="community-form" action={moderate}>
              <input type="hidden" name="id" value={r.id} />
              <label>
                {t("Response to the reporter", "ለሪፖርት አድራጊው መልስ")}
                <textarea name="note" required maxLength={500} />
              </label>
              <button
                className="tp-button tp-secondary"
                name="action"
                value="close"
              >
                {t("Close report", "ሪፖርቱን ዝጋ")}
              </button>
            </form>
          </article>
        ))}
      <h2>{t("Buyer reviews", "የገዢዎች አስተያየት")}</h2>
      {s.reviews.length === 0 && (
        <p>{t("No reviews yet.", "እስካሁን አስተያየት የለም።")}</p>
      )}
      {s.reviews.map((r) => (
        <article key={r.id} className="community-block">
          <a href={"/products/" + r.item}>{t("Open craft", "ዕቃውን ክፈት")}</a>
          <p>
            {r.rating}/5 · {r.text}
          </p>
          <strong>{r.status}</strong>
          <form action={moderate} className="actions">
            <input name="id" type="hidden" value={r.id} />
            <button
              name="action"
              value="publish"
              className="tp-button tp-secondary"
            >
              {t("Publish", "አትም")}
            </button>
            <button
              name="action"
              value="hide"
              className="tp-button tp-secondary"
            >
              {t("Hide", "ደብቅ")}
            </button>
          </form>
        </article>
      ))}
      {user.role === "admin" && (
        <>
          <h2>{t("Editorial stories", "የአርታዒ ታሪኮች")}</h2>
          {[undefined, ...s.stories].map((story) => (
            <details className="tp-disclosure" key={story?.id ?? "new"}>
              <summary>
                {story?.[locale].title ?? t("Write a story", "ታሪክ ጻፍ")}
              </summary>
              <form action={editStory} className="community-form">
                <input
                  name="id"
                  value={story?.id ?? randomUUID()}
                  type="hidden"
                />
                {(["en", "am"] as const).map((lang) => (
                  <fieldset className="stack" key={lang}>
                    <legend>{lang === "en" ? "English" : "አማርኛ"}</legend>
                    <label>
                      {t("Title", "ርዕስ")}
                      <input
                        name={lang + "Title"}
                        maxLength={100}
                        required
                        defaultValue={story?.[lang].title}
                      />
                    </label>
                    <label>
                      {t("Summary", "ማጠቃለያ")}
                      <textarea
                        name={lang + "Summary"}
                        maxLength={240}
                        required
                        defaultValue={story?.[lang].summary}
                      />
                    </label>
                    <label>
                      {t("Story", "ታሪክ")}
                      <textarea
                        name={lang + "Body"}
                        maxLength={5000}
                        required
                        defaultValue={story?.[lang].body}
                      />
                    </label>
                  </fieldset>
                ))}
                <label className="inline-check">
                  <input
                    type="checkbox"
                    name="published"
                    defaultChecked={story?.published}
                  />
                  {t("Publish story", "ታሪኩን አትም")}
                </label>
                <label className="inline-check">
                  <input
                    type="checkbox"
                    name="featured"
                    defaultChecked={story?.featured}
                  />
                  {t("Feature on home page", "በመነሻ ገጽ አሳይ")}
                </label>
                <button className="tp-button tp-primary">
                  {t("Save story", "ታሪኩን አስቀምጥ")}
                </button>
              </form>
            </details>
          ))}
        </>
      )}
    </main>
  );
}
