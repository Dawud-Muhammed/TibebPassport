import "server-only";
import { privateRecordKey } from "./private-key";
import {
  createCipheriv,
  createHmac,
  createDecipheriv,
  randomBytes,
  randomUUID,
} from "node:crypto";
import { z } from "zod";
import {
  readPrivateState,
  updatePrivateState,
} from "@/lib/store/private-state";
import { requireThat } from "./model";

function encryptionKey() {
  const value = process.env.TIBEB_PRIVATE_DATA_KEY?.trim();
  const key = value ? Buffer.from(value, "base64") : null;
  return key?.length === 32 ? key : null;
}
export const documentsAvailable = () => !!encryptionKey();
export function privateFingerprint(
  scope: "tax" | "payout",
  ...values: string[]
) {
  const key = encryptionKey();
  requireThat(
    key,
    "Private document storage is unavailable right now.",
    "የግል ሰነዶች አሁን አይገኙም።",
  );
  return createHmac("sha256", key)
    .update(
      JSON.stringify([
        "tibeb:application:v1",
        scope,
        ...values.map((v) =>
          v.normalize("NFKC").replace(/[\s-]/g, "").toLowerCase(),
        ),
      ]),
    )
    .digest("hex");
}
export function seal(data: Buffer, id: string) {
  const key = encryptionKey();
  requireThat(
    key,
    "Private document storage is unavailable right now.",
    "የግል ሰነዶችን ማስቀመጥ አሁን አይቻልም።",
  );
  const nonce = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", key, nonce);
  cipher.setAAD(Buffer.from(id));
  const body = Buffer.concat([cipher.update(data), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), body]).toString("base64");
}
export function unseal(value: string, id: string) {
  const key = encryptionKey();
  requireThat(
    key,
    "Private document storage is unavailable right now.",
    "የግል ሰነዶች አሁን አይገኙም።",
  );
  const raw = Buffer.from(value, "base64"),
    decipher = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
  decipher.setAAD(Buffer.from(id));
  decipher.setAuthTag(raw.subarray(12, 28));
  return Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]);
}
const fileStore = z.object({
  data: z.string().optional(),
  type: z.enum(["image/jpeg", "image/png", "application/pdf"]).optional(),
});
const emptyFile = (): z.infer<typeof fileStore> => ({});
export async function prepareDocument(
  value: FormDataEntryValue | null,
  photoOnly = false,
) {
  requireThat(
    value instanceof File && value.size > 0 && value.size <= 300 * 1024,
    "Choose a JPG, PNG or PDF file under 300 KB.",
    "ከ300 ኪባ ያነሰ JPG፣ PNG ወይም PDF ይምረጡ።",
  );
  const bytes = Buffer.from(await value.arrayBuffer());
  const type = bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
    ? "image/jpeg"
    : bytes
          .subarray(0, 8)
          .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
      ? "image/png"
      : !photoOnly && bytes.subarray(0, 5).toString() === "%PDF-"
        ? "application/pdf"
        : null;
  requireThat(
    type,
    "The file format could not be read. Use a JPG or PNG photo, or PDF papers.",
    "ፋይሉን ማንበብ አልተቻለም። JPG፣ PNG ወይም PDF ይጠቀሙ።",
  );
  const id = randomUUID();
  return { id, type, data: seal(bytes, id) } as const;
}
export async function saveDocument(
  doc: Awaited<ReturnType<typeof prepareDocument>>,
) {
  await updatePrivateState(
    privateRecordKey("proof", doc.id),
    fileStore,
    emptyFile,
    (state) => {
      state.type = doc.type;
      state.data = doc.data;
    },
  );
}
export async function loadDocument(id: string) {
  const row = await readPrivateState(
    privateRecordKey("proof", id),
    fileStore,
    emptyFile,
  );
  return row.data && row.type
    ? { data: unseal(row.data, id), type: row.type }
    : null;
}
