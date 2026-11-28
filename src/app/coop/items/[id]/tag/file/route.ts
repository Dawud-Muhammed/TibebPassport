import { getConsoleItem } from "@/lib/domain/console";
import { hashStoryDocument } from "@/lib/domain/canonical";
import { getServerEnv } from "@/lib/env";
import { getT } from "@/lib/i18n/server";
import { hangTagSvg } from "@/lib/print/hang-tag";
import { idSchema } from "@/lib/domain/schemas";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const record = idSchema.safeParse(id).success
    ? await getConsoleItem(id)
    : null;
  if (!record?.item.assetAddress || !record.document)
    return new Response(null, { status: 404 });
  const { locale } = await getT();
  const url = new URL(
    "/p/" + record.item.assetAddress,
    getServerEnv().NEXT_PUBLIC_APP_URL,
  ).href;
  const svg = await hangTagSvg({
    address: record.item.assetAddress,
    url,
    locale,
    title:
      record.document.tibeb.craft.title[locale] ??
      record.document.tibeb.craft.title.en,
    seed: hashStoryDocument(record.document),
    sample: record.document.tibeb.sampleData,
  });
  const download = new URL(request.url).searchParams.get("download") === "1";
  return new Response(svg, {
    headers: {
      "content-type": "image/svg+xml; charset=UTF-8",
      "cache-control": "private, no-store",
      "content-disposition": `${download ? "attachment" : "inline"}; filename="${id}-tag.svg"`,
      "x-content-type-options": "nosniff",
    },
  });
}
