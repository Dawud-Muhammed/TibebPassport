import { accountEntryPath } from "@/lib/identity/model";
import { notFound, redirect } from "next/navigation";
import { DocumentImage } from "@/components/document-image";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { managedProducts } from "@/lib/marketplace/products";
import { getT } from "@/lib/i18n/server";
import { PrintTags } from "./print";
import "../../catalog.css";
export default async function Tags({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [user, { id }, { t }] = await Promise.all([
    currentMarketplaceUser(),
    params,
    getT(),
  ]);
  if (!user) redirect(accountEntryPath("login", `/coop/catalog/${id}/tags`));
  const p = (await managedProducts(user)).find(
    (row) => row.id === id && !["removed", "approving"].includes(row.status),
  );
  if (!p?.units.length) notFound();
  return (
    <main className="coop-main catalogue">
      <div className="catalog-no-print">
        <h1>{t("Hang tags", "የዕቃ መለያዎች")}</h1>
        <PrintTags label={t("Print all tags", "መለያዎችን ሁሉ ያትሙ")} />
      </div>
      <div className="catalog-tags">
        {p.units.map((u, i) => (
          <article key={u.id}>
            <strong>{p.cooperativeName}</strong>
            <h2>{p.title}</h2>
            <p>
              {i + 1} / {p.stock}
            </p>
            <DocumentImage
              src={"/api/qr/" + u.assetAddress + "?source=tag"}
              eager
              width={180}
              height={180}
              alt={t("Scan for the maker’s story", "የባለሙያውን ታሪክ ለማየት ይቃኙ")}
            />
            <a href={"/p/" + u.assetAddress}>
              {t("Open this passport", "ይህን ፓስፖርት ይክፈቱ")}
            </a>
          </article>
        ))}
      </div>
    </main>
  );
}
