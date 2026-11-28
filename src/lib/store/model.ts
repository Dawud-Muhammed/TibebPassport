import { createHash } from "node:crypto";
import { z } from "zod";
import {
  cooperativeSchema,
  makerSchema,
  craftItemSchema,
  storyDocumentSchema,
  saleReceiptSchema,
} from "../domain/schemas";

export const mediaSchema = z
  .object({
    contentType: z.literal("image/webp"),
    data: z.base64().min(4).max(200_000),
  })
  .strict()
  .refine(({ data }) => {
    const bytes = Buffer.from(data, "base64");
    return (
      bytes.length <= 150_000 &&
      bytes.toString("ascii", 0, 4) === "RIFF" &&
      bytes.toString("ascii", 8, 12) === "WEBP"
    );
  }, "Upload a WebP image of at most 150 KB.");

export const schemas = {
  cooperatives: cooperativeSchema,
  makers: makerSchema,
  items: craftItemSchema,
  stories: storyDocumentSchema,
  receipts: saleReceiptSchema,
  media: mediaSchema,
  reviewPhotos: mediaSchema,
  makerPortraits: mediaSchema,
  registrations: z.strictObject({ digest: z.string().regex(/^[0-9a-f]{64}$/) }),
};
export type Table = keyof typeof schemas;
export type Row<K extends Table> = z.output<(typeof schemas)[K]>;

const idSchema = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9:_-]{0,109}$/);
export function recordId(value: string) {
  return idSchema.parse(value);
}

export function parseRow<K extends Table>(table: K, value: unknown): Row<K> {
  return schemas[table].parse(value) as Row<K>;
}

export type LimitOptions = { scope?: "mint" | "login"; reservation?: string };

export interface RecordStore {
  get<K extends Table>(table: K, id: string): Promise<Row<K> | null>;
  list<K extends Table>(table: K): Promise<Row<K>[]>;
  put<K extends Table>(table: K, id: string, row: Row<K>): Promise<void>;
  create<K extends Table>(table: K, id: string, row: Row<K>): Promise<boolean>;
  consumeMint(
    ip: string,
    hourlyLimit: number,
    dailyLimit: number,
    nowMs?: number,
    options?: LimitOptions,
  ): Promise<boolean>;
}

export function mintWindows(
  ip: string,
  hourlyLimit: number,
  dailyLimit: number,
  nowMs: number,
) {
  z.string().min(1).max(256).parse(ip);
  z.int().positive().parse(hourlyLimit);
  z.int().positive().parse(dailyLimit);
  z.int().nonnegative().parse(nowMs);
  const hashedIp = createHash("sha256").update(ip).digest("hex");
  const hour = 3_600_000;
  const day = 24 * hour;
  const hourNumber = Math.floor(nowMs / hour);
  const dayNumber = Math.floor(nowMs / day);
  return [
    {
      key: `hour:${hourNumber}:${hashedIp}`,
      end: (hourNumber + 1) * hour,
      limit: hourlyLimit,
    },
    { key: `day:${dayNumber}`, end: (dayNumber + 1) * day, limit: dailyLimit },
  ] as const;
}
