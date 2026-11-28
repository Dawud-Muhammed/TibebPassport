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
      <h1>{t("Print a craft tag", "የዕቃ መለያ ያትሙ")}</h1>
      {record.item.assetAddress && record.document ? (
        <>
          <p>
            {t(
              "Attach this tag to the craft. Shoppers can scan it with their phone to read the maker’s story. Print at actual size on 50 × 90 mm paper.",
              "መለያውን ከዕቃው ጋር ያያይዙ። ገዢዎች የባለሙያውን ታሪክ ለማንበብ በስልካቸው ሊቃኙት ይችላሉ። በ50 × 90 ሚሜ ወረቀት ላይ በትክክለኛው መጠን ያትሙ።",
            )}
          </p>
          <div className="hang-tag-paper">
            <DocumentImage
              eager
              src={src}
              alt={
                t("Tag for ", "የሚታተም መለያ · ") +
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
            "The tag will be ready when this craft has a passport.",
            "የዕቃው ፓስፖርት ሲዘጋጅ መለያውን ማተም ይችላሉ።",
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
