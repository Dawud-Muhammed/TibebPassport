import { accountEntryPath } from "@/lib/identity/model";
import Link from "next/link";
import { redirect } from "next/navigation";
import { managedProducts, isSeller } from "@/lib/marketplace/products";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { readCommerce } from "@/lib/commerce/inventory";
import { etb, holdsStock } from "@/lib/commerce/model";
import { scanTotals } from "@/lib/community/scans";
import { getT } from "@/lib/i18n/server";
import "@/app/shop/gallery.css";
export default async function Insights() {
  const user = await currentMarketplaceUser();
  if (!user) redirect(accountEntryPath("login", "/coop/insights"));
  if (!isSeller(user)) redirect("/account");
  const [{ t }, products, state, scans] = await Promise.all([
    getT(),
    managedProducts(user),
    readCommerce(),
    scanTotals(),
  ]);
  const orders = state.orders.filter((o) => o.coopId === user.cooperativeId);
  const ids = new Set(orders.map((o) => o.id));
  const gross = state.ledger
    .filter((l) => ids.has(l.orderId))
    .reduce((a, l) => a + l.cooperativeGrossMinor, 0);
  return (
    <main className="community-page">
      <Link
        prefetch={false}
        className="tp-button tp-quiet"
        href="/coop/catalog"
      >
        ← {t("Our catalogue", "የማኅበራችን ዕቃዎች")}
      </Link>
      <h1>{t("Sales and tag scans", "ሽያጭና የመለያ ቅኝቶች")}</h1>
      <p>
        {t(
          "Cooperative share of confirmed test payments, including refunds, before provider fees.",
          "ከተረጋገጡ የሙከራ ክፍያዎች የማኅበሩ ድርሻ፣ ተመላሽ ክፍያን ጨምሮ ከአገልግሎት ክፍያ በፊት።",
        )}{" "}
        <strong>{etb(gross)}</strong>
      </p>
      <Link prefetch={false} className="tp-button tp-secondary" href="/orders">
        {t("Orders and statements", "ትዕዛዞችና የሂሳብ መግለጫዎች")}
      </Link>
      <p>
        {t(
          "Tag opens count visits through your printed marketplace tags. Repeat visits count again.",
          "የመለያ ቅኝት በታተሙ የገበያ መለያዎች በኩል የተደረጉ ጉብኝቶችን ይቆጥራል። ተደጋጋሚ ጉብኝትም ይቆጠራል።",
        )}
      </p>
      {products.map((p) => {
        const lines = (arr: typeof orders) =>
          arr.flatMap((o) => o.lines).filter((l) => l.itemId === p.id);
        const paid = lines(orders.filter((o) => o.payment === "paid"));
        const reserved = new Set(
          lines(orders.filter(holdsStock)).map((l) => l.unitId),
        );
        return (
          <article key={p.id} className="community-block">
            <h2>{p.title}</h2>
            <dl>
              <dt>
                {t(
                  "Issued units outside active orders",
                  "በትዕዛዝ ውጭ ያሉ የተመዘገቡ ዕቃዎች",
                )}
              </dt>
              <dd>{p.units.filter((u) => !reserved.has(u.id)).length}</dd>
              <dt>{t("Paid units", "የተከፈለባቸው ዕቃዎች")}</dt>
              <dd>{paid.length}</dd>
              <dt>{t("Tag opens", "የመለያ ቅኝቶች")}</dt>
              <dd>
                {[
                  ...p.units.map((u) => u.assetAddress),
                  ...p.revisions.map((r) => r.previousAddress),
                ].reduce((n, a) => n + (scans[a] ?? 0), 0)}
              </dd>
            </dl>
          </article>
        );
      })}
    </main>
  );
}
