import { accountEntryPath } from "@/lib/identity/model";
import { redirect } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { readIdentity } from "@/lib/identity/data";
import { getServerEnv } from "@/lib/env";
import { categories, categoryLabels } from "@/lib/marketplace/product-model";
import { stages } from "@/lib/commerce/stages";
import { timelineSteps } from "@/lib/commerce/model";
import { readCommissionRules } from "@/lib/community/commission";
import { orderTemplates } from "@/lib/community/templates";
import { updateRate, updateTemplate } from "./actions";
import "@/app/shop/gallery.css";
export default async function Operations() {
  const user = await currentMarketplaceUser();
  if (!user) redirect(accountEntryPath("login", "/admin/operations"));
  if (user.role !== "admin") redirect("/account");
  const [{ t, locale }, rates, templates, identity] = await Promise.all([
    getT(),
    readCommissionRules(),
    orderTemplates(),
    readIdentity(),
  ]);
  const groups = Object.values(identity.applications).filter(
    (a) => a.status === "approved",
  );
  const choices = [
    ...groups.map((x) => ({
      kind: "cooperative",
      id: x.id,
      label: x.name,
      rate: rates.cooperatives[x.id],
    })),
    ...categories.map((key) => ({
      kind: "category",
      id: key,
      label: categoryLabels[key][locale === "en" ? 0 : 1],
      rate: rates.categories[key],
    })),
  ];
  return (
    <main className="community-page">
      <a href="/admin" className="tp-button tp-quiet">
        ← {t("Administration", "አስተዳደር")}
      </a>
      <h1>{t("Marketplace settings", "የገበያ ቅንብሮች")}</h1>
      <h2>{t("Commission", "ኮሚሽን")}</h2>
      <p>
        {t(
          "A cooperative rate takes priority over a category rate. Leave a field empty to use the next rate. New rates apply to new orders.",
          "የማኅበሩ ተመን ከምድቡ ተመን ይቀድማል። ቀጣዩን ተመን ለመጠቀም ቦታውን ባዶ ይተዉ። ለውጦች ለአዲስ ትዕዛዞች ይውላሉ።",
        )}{" "}
        {t("Default", "መደበኛ")} · {getServerEnv().TIBEB_COMMISSION_BPS / 100}%
      </p>
      {choices.map((c) => (
        <form
          key={c.kind + c.id}
          className="gallery-search"
          action={updateRate}
        >
          <input type="hidden" name="kind" value={c.kind} />
          <input type="hidden" name="key" value={c.id} />
          <label>
            {c.label} (%)
            <input
              type="number"
              min={0}
              max={100}
              step=".01"
              name="percent"
              defaultValue={c.rate === undefined ? "" : c.rate / 100}
            />
          </label>
          <button className="tp-button tp-secondary">
            {t("Save rate", "ተመን አስቀምጥ")}
          </button>
        </form>
      ))}
      <h2>{t("Order messages", "የትዕዛዝ መልእክቶች")}</h2>
      <p>
        {t(
          "Leave both fields empty to restore the original message.",
          "መደበኛውን መልእክት ለመመለስ ሁለቱንም ቦታዎች ባዶ ይተዉ።",
        )}
      </p>
      {timelineSteps.map((step) => (
        <details className="tp-disclosure" key={step}>
          <summary>{stages[step][locale === "am" ? 1 : 0]}</summary>
          <form action={updateTemplate} className="community-form">
            <input type="hidden" name="step" value={step} />
            {(["en", "am"] as const).map((l) => (
              <label key={l}>
                {l === "en" ? "English" : "አማርኛ"}
                <textarea
                  maxLength={280}
                  name={l}
                  defaultValue={templates[step]?.[l]}
                />
              </label>
            ))}
            <button className="tp-button tp-primary">
              {t("Save message", "መልእክት አስቀምጥ")}
            </button>
          </form>
        </details>
      ))}
    </main>
  );
}
