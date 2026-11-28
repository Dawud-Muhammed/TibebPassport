import { accountEntryPath } from "@/lib/identity/model";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DocumentImage } from "@/components/document-image";
import { LinkButton } from "@/components/ui";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import {
  managedProducts,
  isReviewer,
  isSeller,
} from "@/lib/marketplace/products";
import { categoryLabels, statusLabels } from "@/lib/marketplace/product-model";
import { getT } from "@/lib/i18n/server";
import "./catalog.css";

export default async function CataloguePage() {
  const [{ locale, t }, user] = await Promise.all([
    getT(),
    currentMarketplaceUser(),
  ]);
  if (!user) redirect(accountEntryPath("login", "/coop/catalog"));
  const products = await managedProducts(user),
    reviewer = isReviewer(user);
  return (
    <main className="coop-main catalogue">
      <header className="coop-title">
        <h1>
          {reviewer
            ? t("Craft reviews", "የዕቃ ግምገማ")
            : t("Our catalogue", "የማኅበራችን ዕቃዎች")}
        </h1>
        {isSeller(user) && (
          <LinkButton href="/coop/catalog/new">
            {t("Add a craft", "ዕቃ ያክሉ")}
          </LinkButton>
        )}
      </header>
      {isSeller(user) && (
        <LinkButton href="/coop/insights" variant="secondary">
          {t("Sales and tag scans", "ሽያጭና የመለያ ቅኝቶች")}
        </LinkButton>
      )}
      {!isSeller(user) && !reviewer ? (
        <LinkButton href="/apply">
          {t("Apply as a cooperative", "በማኅበር ስም ያመልክቱ")}
        </LinkButton>
      ) : products.length === 0 ? (
        <p>
          {reviewer
            ? t("No crafts have been sent for review.", "ለግምገማ የቀረበ ዕቃ የለም።")
            : t(
                "Your catalogue is empty. Add a craft and send it for review.",
                "የዕቃዎች መዝገብዎ ባዶ ነው። ዕቃ ያክሉና ለግምገማ ይላኩ።",
              )}
        </p>
      ) : (
        <ul className="catalog-list">
          {products.map((p) => (
            <li key={p.id}>
              <DocumentImage src={p.image} alt="" width={88} height={88} />
              <div>
                <Link href={"/coop/catalog/" + p.id}>{p.title}</Link>
                <p>
                  {categoryLabels[p.category][locale === "am" ? 1 : 0]} ·{" "}
                  {p.cooperativeName}
                </p>
              </div>
              <strong>{statusLabels[p.status][locale === "am" ? 1 : 0]}</strong>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
