import "server-only";
import sharp from "sharp";
import { sha256Hex } from "../domain/canonical";
import type { RecordStore, Row } from "../store";
import { ApiError } from "./api";

export async function validateCraftPhoto(photo: Row<"media">) {
  try {
    const image = sharp(Buffer.from(photo.data, "base64"), {
      limitInputPixels: 16_000_000,
      failOn: "error",
    });
    const info = await image.metadata();
    if (info.format !== "webp" || (info.pages ?? 1) > 1) throw new Error();
    // Verify that even the last scanline decodes before a permanent passport can refer to these bytes.
    await image.stats();
  } catch {
    throw new ApiError(
      400,
      "PHOTO_INVALID",
      "This photo could not be opened. Choose another image.",
    );
  }
}
export async function saveCraftPhoto(store: RecordStore, photo: Row<"media">) {
  await validateCraftPhoto(photo);
  const id = sha256Hex(photo.data);
  await store.create("media", id, photo);
  return "/api/media/" + id;
}

export async function saveMakerPhoto(store: RecordStore, photo: Row<"media">) {
  await validateCraftPhoto(photo);
  const id = sha256Hex(photo.data);
  await store.create("makerPortraits", id, photo);
  return "/api/maker-photos/" + id;
}
