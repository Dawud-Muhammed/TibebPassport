import { accountEntryPath } from "@/lib/identity/model";
import Link from "next/link";
import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { isSeller, managedProducts } from "@/lib/marketplace/products";
import { getApprovedCooperative } from "@/lib/identity/service";
import { getT } from "@/lib/i18n/server";
import { ProductForm } from "../form";
import "../catalog.css";
export default async function NewCraft() {
  const [{ t, locale }, user] = await Promise.all([
    getT(),
    currentMarketplaceUser(),
  ]);
  if (!user) redirect(accountEntryPath("login", "/coop/catalog/new"));
  if (
    !isSeller(user) ||
    !user.cooperativeId ||
    !(await getApprovedCooperative(user.cooperativeId))
  )
    redirect("/apply");
  const records = await managedProducts(user);
  const makers = [
    ...new Map(
      records
        .filter((p) => p.status !== "removed")
        .map(
          ({
            makerId,
            makerFirstName,
            makerRegion,
            makerStory,
            skills,
            practiceYears,
            makerPhoto,
          }) => [
            makerId,
            {
              makerId,
              makerFirstName,
              makerRegion,
              makerStory,
              skills,
              practiceYears,
              makerPhoto,
            },
          ],
        ),
    ).values(),
  ];
  return (
    <main className="coop-main catalogue">
      <Link className="coop-back" href="/coop/catalog">
        {t("Our catalogue", "የማኅበራችን ዕቃዎች")}
      </Link>
      <h1>{t("Add a craft", "ዕቃ ያክሉ")}</h1>
      <ProductForm id={randomUUID()} locale={locale} makers={makers} />
    </main>
  );
}
