import Link from "next/link";
import { notFound } from "next/navigation";
import { directory } from "@/lib/community/catalog";
import { getT } from "@/lib/i18n/server";
import { ListingGrid } from "./listing-grid";
import { DocumentImage } from "./document-image";
import { SampleDataBadge } from "./ui";
import { getApprovedCooperative } from "@/lib/identity/service";
import { idSchema } from "@/lib/domain/schemas";
export async function MarketProfile({
  id,
  kind,
}: {
  id: string;
  kind: "maker" | "cooperative";
}) {
  if (!idSchema.safeParse(id).success) notFound();
  const { t, locale } = await getT();
  const [{ listings, unavailable }, issuer] = await Promise.all([
    directory(locale, true),
    kind === "cooperative" ? getApprovedCooperative(id) : null,
  ]);
  const maker = kind === "maker";
  const rows = listings.filter(
    (x) => (maker ? x.makerId : x.cooperativeId) === id,
  );
  const first = rows[0];
  if (!first && !issuer) {
    if (unavailable)
      return (
        <main className="community-page">
          <h1>{t("Profile unavailable", "መገለጫው አልተገኘም")}</h1>
          <p>{t("Refresh to try again.", "ገጹን ያድሱ።")}</p>
        </main>
      );
    notFound();
  }

  return (
    <main className="community-page">
      <Link prefetch={false} href="/shop" className="tp-button tp-quiet">
        ← {t("shop")}
      </Link>
      {first?.sample && (
        <div>
          <SampleDataBadge locale={locale} />
        </div>
      )}
      <h1>
        {maker ? first?.makerName : (issuer?.name ?? first?.cooperativeName)}
      </h1>
      <p>{maker ? first?.makerRegion : (issuer?.region ?? first?.region)}</p>
      {maker && first?.makerPhoto && (
        <DocumentImage
          src={first.makerPhoto}
          width={240}
          height={240}
          alt={first.makerName}
        />
      )}
      {maker && first?.story && <p>{first.story}</p>}
      {maker && first?.skills && (
        <p>
          <strong>{t("Skills", "ሙያዎች")}</strong> · {first.skills}
        </p>
      )}
      {maker && first?.years !== undefined && (
        <p>
          {t("Years of practice", "የልምድ ዓመታት")} · {first.years}
        </p>
      )}
      {issuer && (
        <p>
          {issuer.verifiedLevel === "field_verified"
            ? t("Documents and field visit checked", "ሰነዶችና የመስክ ጉብኝት ተረጋግጠዋል")
            : t("Documents checked", "ሰነዶች ተረጋግጠዋል")}
        </p>
      )}
      <h2>{t("Crafts", "የእጅ ሥራዎች")}</h2>
      {rows.length ? (
        <ListingGrid rows={rows} locale={locale} />
      ) : (
        <p>{t("No crafts are listed yet.", "እስካሁን የቀረበ ዕቃ የለም።")}</p>
      )}
    </main>
  );
}
