import { DocumentImage } from "@/components/document-image";
import { notFound } from "next/navigation";
import { getConsoleItem } from "@/lib/domain/console";
import { idSchema } from "@/lib/domain/schemas";
import { getT } from "@/lib/i18n/server";
import { LinkButton } from "@/components/ui";
import { TagActions } from "./actions";
import "./tag.css";

export default async function Tag({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();
  const record = await getConsoleItem(id);
  if (!record) notFound();
  const { locale, t } = await getT();
  const src = `/coop/items/${id}/tag/file`;
  return (
    <main className="tag-screen stack">
      <h1>{t("Print a hang tag", "የዕቃ መለያ አትም")}</h1>
      {record.item.assetAddress && record.document ? (
        <>
          <p>
            {t(
              "Print at actual size on 50 × 90 mm stock.",
              "በ50 × 90 ሚሜ ወረቀት ላይ በትክክለኛው መጠን ያትሙ።",
            )}
          </p>
          <div className="hang-tag-paper">
            <DocumentImage
              eager
              src={src}
              alt={
                t("Printable hang tag for ", "የሚታተም መለያ · ") +
                (record.item.title[locale] ?? record.item.title.en)
              }
              width={500}
              height={900}
            />
          </div>
          <TagActions source={src} id={id} locale={locale} />
        </>
      ) : (
        <p>
          {t(
            "Finish recording this craft on Solana to create its hang tag.",
            "የዕቃውን መለያ ለማዘጋጀት በሶላና ላይ ምዝገባውን ያጠናቅቁ።",
          )}
        </p>
      )}
      <div>
        <LinkButton variant="quiet" href={`/coop/items/${id}`}>
          {t("Back to craft", "ወደ ምርቱ ተመለስ")}
        </LinkButton>
      </div>
    </main>
  );
}
