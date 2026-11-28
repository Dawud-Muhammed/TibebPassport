import { accountEntryPath } from "@/lib/identity/model";
import { ArchiveForm } from "../archive";
import Link from "next/link";
import { getCalendar } from "@/lib/i18n/calendar";
import { notFound, redirect } from "next/navigation";
import { DocumentImage } from "@/components/document-image";
import { LinkButton } from "@/components/ui";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import {
  managedProducts,
  isReviewer,
  isSeller,
} from "@/lib/marketplace/products";
import { getT } from "@/lib/i18n/server";
import { ProductControls, ProductForm } from "../form";
import "../catalog.css";
export default async function CraftReview({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, user, { t, locale }] = await Promise.all([
    params,
    currentMarketplaceUser(),
    getT(),
  ]);
  if (!user) redirect(accountEntryPath("login", `/coop/catalog/${id}`));
  const p = (await managedProducts(user)).find((r) => r.id === id);
  if (!p) notFound();
  const { formatDate } = await getCalendar(locale);
  const seller = isSeller(user) && p.cooperativeId === user.cooperativeId,
    reviewer = isReviewer(user);
  return (
    <main className="coop-main catalogue">
      <Link className="coop-back" href="/coop/catalog">
        {t("Craft catalogue", "የዕቃ መዝገብ")}
      </Link>
      <h1>{p.title}</h1>
      {p.note && <p className="coop-demo">{p.note}</p>}
      {seller && ["draft", "changes_requested"].includes(p.status) ? (
        <ProductForm key={p.version} id={p.id} locale={locale} product={p} />
      ) : (
        <section className="catalog-review">
          <div>
            <DocumentImage
              src={p.image}
              alt={p.title}
              className="coop-item-photo"
              width={768}
              height={540}
            />
            <details>
              <summary>
                {t("View making photo", "ዕቃው ሲሠራ የተነሳውን ፎቶ ይመልከቱ")}
              </summary>
              <DocumentImage
                className="catalog-preview"
                src={"/api/catalog/evidence/" + p.id}
                alt={t("Craft in progress", "ዕቃው በሥራ ላይ")}
                width={380}
                height={280}
              />
            </details>
          </div>
          <div>
            <h2>
              {p.makerFirstName} · {p.makerRegion}
            </h2>
            <p>{p.makerStory}</p>
            <dl className="catalog-facts">
              {[
                [t("Cooperative", "ማኅበር"), p.cooperativeName],
                [t("Materials", "ግብዓቶች"), p.materials],
                [t("Size", "መጠን"), p.size],
                [t("Weight (g)", "ክብደት (ግራም)"), p.weightGrams],
                [t("Price (ETB)", "ዋጋ (ብር)"), p.priceEtb],
                [t("Care", "አጠባበቅ"), p.care],
                [
                  t("Consent recorded", "ፈቃድ የተመዘገበበት ቀን"),
                  formatDate(p.consentAt),
                ],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}
      <ProductControls
        key={p.version}
        p={p}
        reviewer={reviewer}
        seller={seller}
        locale={locale}
      />
      {p.archiveConsentAt && p.status !== "removed" && (
        <ArchiveForm
          productId={p.id}
          units={p.units.filter(
            (u) => !p.archives.some((a) => a.unitId === u.id),
          )}
          locale={locale}
        />
      )}
      {p.units.length > 0 && !["removed", "approving"].includes(p.status) && (
        <LinkButton
          variant="secondary"
          href={"/coop/catalog/" + p.id + "/tags"}
        >
          {t("View and print tags", "መለያዎችን ይመልከቱና ያትሙ")}
        </LinkButton>
      )}
    </main>
  );
}
