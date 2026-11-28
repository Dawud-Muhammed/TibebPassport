import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { getStore } from "@/lib/store";
import { craftPhotoPath } from "@/lib/domain/craft-photo";
import { ImageResponse } from "next/og";
import { motifPaths, weave } from "@/components/tibeb-band";
import { hashStoryDocument, sha256Hex } from "@/lib/domain/canonical";
import { passportRecord } from "@/lib/domain/catalog";
import { addressSchema } from "@/lib/domain/schemas";

export const alt =
  "Tibeb Passport · ጥበብ · Open the passport to check the maker record. የሠሪውን መዝገብ ለማጣራት ፓስፖርቱን ይክፈቱ።";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const dynamic = "force-dynamic";

export default async function PassportImage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  const record = await passportRecord(address).catch(() => null);
  const seed = record ? hashStoryDocument(record.document) : sha256Hex(address);
  const tiles = weave(seed);
  const title = record?.item.title.en ?? "Craft passport";
  const subtitle = record?.item.title.am ?? "የእጅ ሥራ ፓስፖርት";
  const validAddress = addressSchema.safeParse(address).success;
  const mediaId =
    record &&
    craftPhotoPath(record.document.image)?.match(
      /^\/api\/media\/([a-f0-9]{64})$/,
    )?.[1];
  const photo = mediaId ? await getStore().get("media", mediaId) : null;
  const thumbnail = photo
    ? await sharp(Buffer.from(photo.data, "base64"), {
        limitInputPixels: 16_000_000,
      })
        .resize(310, 350, { fit: "contain", background: "#e9e0cd" })
        .png()
        .toBuffer()
        .catch(() => null)
    : null;
  const [display, ethiopic] = await Promise.all([
    readFile(join(process.cwd(), "src/app/fonts/bricolage-og.woff")),
    readFile(join(process.cwd(), "src/app/fonts/ethiopic-og.woff")),
  ]);
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#F4EEE2",
        color: "#16140F",
        fontFamily: "Bricolage, Ethiopic",
        fontWeight: 700,
        padding: "40px 56px",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderBottom: "2px solid #16140F",
          paddingBottom: 18,
          fontSize: 28,
        }}
      >
        <span>Tibeb Passport · ጥበብ</span>
        <span style={{ fontSize: 22 }}>Test money only · የሙከራ ገንዘብ ብቻ</span>
      </div>
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", width: 790 }}>
          {record?.document.tibeb.sampleData && (
            <span
              style={{
                display: "flex",
                color: "#B23A2B",
                fontSize: 24,
                letterSpacing: 1,
              }}
            >
              Sample data · ናሙና
            </span>
          )}
          <div
            style={{
              fontSize: title.length > 36 ? 58 : 78,
              lineHeight: 1.06,
              letterSpacing: -2.5,
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 32, color: "#1E2A55", marginTop: 12 }}>
            {subtitle}
          </div>
        </div>
        {thumbnail ? (
          <img
            width={310}
            height={350}
            src={"data:image/png;base64," + thumbnail.toString("base64")}
            alt=""
          />
        ) : (
          <svg width="220" height="260" viewBox="0 0 100 120">
            <rect
              x="1"
              y="1"
              width="98"
              height="118"
              fill="#E9E0CD"
              stroke="#16140F"
            />
            {Array.from({ length: 30 }, (_, i) => {
              const tile = tiles[i % tiles.length]!;
              return (
                <path
                  key={i}
                  d={motifPaths[tile.motif]}
                  fillRule="evenodd"
                  fill={tile.dye}
                  transform={`translate(${7 + (i % 5) * 18} ${7 + Math.floor(i / 5) * 18})`}
                />
              );
            })}
          </svg>
        )}
      </div>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          borderTop: "2px solid #16140F",
          paddingTop: 14,
        }}
      >
        <span style={{ fontSize: 22, color: "#1E2A55" }}>
          Open the passport to check the record. · መዝገቡን ለማረጋገጥ ፓስፖርቱን ይክፈቱ።
        </span>
        {validAddress && (
          <span style={{ fontSize: 19, letterSpacing: 1.5, marginTop: 6 }}>
            {address}
          </span>
        )}
      </div>
    </div>,
    {
      ...size,
      fonts: [
        { name: "Bricolage", data: display, weight: 700, style: "normal" },
        { name: "Ethiopic", data: ethiopic, weight: 700, style: "normal" },
      ],
    },
  );
}
