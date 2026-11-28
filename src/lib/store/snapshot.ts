import { z } from "zod";
import bundled from "../../../seed/catalog.json";
import { sampleCooperative, sampleItem, sampleMaker } from "../../../seed/demo";
import { hashStoryDocument } from "../domain/canonical";
import { addressSchema, signatureSchema } from "../domain/schemas";
import { buildStoryDocument } from "../domain/story";
import { verifyVouch, vouchMessage } from "../domain/vouch";
import { publicSchema } from "../env-public";
import {
  parseRow,
  recordId,
  type RecordStore,
  type Row,
  type Table,
} from "./model";

// The file contains identifiers and signatures only. Public descriptive fields
// are rebuilt from the same frozen templates used by the two seed commands.
const evidenceSchema = z.strictObject({
  asset: addressSchema,
  collection: addressSchema,
  issuer: addressSchema,
  vouch: signatureSchema,
});
export type Evidence = z.infer<typeof evidenceSchema>;
export const snapshotSchema = z.strictObject({
  version: z.literal(1),
  catalog: z
    .strictObject({
      origin: publicSchema.shape.NEXT_PUBLIC_APP_URL.pipe(
        z.string().startsWith("https://"),
      ),
      status: z.enum(["staged", "confirmed"]).default("confirmed"),
      genuine: evidenceSchema,
      lookalike: evidenceSchema,
      listed: z.boolean(),
    })
    .refine(
      ({ genuine, lookalike }) =>
        new Set([
          genuine.asset,
          genuine.collection,
          genuine.issuer,
          lookalike.asset,
          lookalike.collection,
          lookalike.issuer,
        ]).size === 6,
      "Each passport needs its own asset, collection and issuer.",
    )
    .refine(
      (catalog) => catalog.status !== "staged" || !catalog.listed,
      "A staged catalog cannot be listed for sale.",
    )
    .nullable(),
});
export type Snapshot = z.infer<typeof snapshotSchema>;
export type CatalogStatus = NonNullable<Snapshot["catalog"]>["status"];
export type SeedKind = "genuine" | "lookalike";
export const seedIds = {
  genuine: sampleItem.id,
  lookalike: sampleItem.id + "-lookalike",
};

export function publicPassport(
  kind: SeedKind,
  record: Evidence,
  origin: string,
  listed: boolean,
  status: CatalogStatus = "confirmed",
) {
  const genuine = kind === "genuine";
  const cooperative = {
    ...sampleCooperative(record.issuer),
    ...(!genuine && { id: "lookalike-weavers", status: "pending" as const }),
    ...(status === "confirmed" && { collectionAddress: record.collection }),
  };
  const item = {
    ...sampleItem,
    id: seedIds[kind],
    cooperativeId: cooperative.id,
    ...(status === "confirmed" && {
      assetAddress: record.asset,
      collectionAddress: record.collection,
    }),
    listed: status === "confirmed" && genuine && listed,
  };
  const document = buildStoryDocument({
    item,
    maker: sampleMaker,
    cooperative: { ...cooperative, collectionAddress: record.collection },
    origin,
    assetAddress: record.asset,
  });
  const digest = hashStoryDocument(document);
  const message = vouchMessage(record.asset, digest, item.makerId);
  const vouch = { message, signer: record.issuer, signature: record.vouch };
  if (!verifyVouch(vouch, message, record.issuer))
    throw new Error("The frozen seed story has an invalid vouch.");
  document.tibeb.vouch = vouch;
  return { item, document, cooperative, digest };
}

export class SnapshotStore implements RecordStore {
  private readonly rows = new Map<Table, Map<string, unknown>>();

  constructor(configuredOrigin: string, contents: unknown = bundled) {
    const { catalog } = snapshotSchema.parse(contents);
    if (!catalog || catalog.origin !== configuredOrigin) return;
    const { genuine, lookalike } = catalog;
    const passports = [
      publicPassport(
        "genuine",
        genuine,
        catalog.origin,
        catalog.listed,
        catalog.status,
      ),
      publicPassport(
        "lookalike",
        lookalike,
        catalog.origin,
        false,
        catalog.status,
      ),
    ];
    this.rows.set("makers", new Map([[sampleMaker.id, sampleMaker]]));
    this.rows.set(
      "cooperatives",
      new Map([[passports[0]!.cooperative.id, passports[0]!.cooperative]]),
    );
    this.rows.set(
      "items",
      new Map(passports.map(({ item }) => [item.id, item])),
    );
    this.rows.set(
      "stories",
      new Map(passports.map(({ item, document }) => [item.id, document])),
    );
  }

  async get<K extends Table>(table: K, id: string): Promise<Row<K> | null> {
    const row = this.rows.get(table)?.get(recordId(id));
    return row ? parseRow(table, row) : null;
  }
  async list<K extends Table>(table: K): Promise<Row<K>[]> {
    return Array.from(this.rows.get(table)?.values() ?? [], (row) =>
      parseRow(table, row),
    );
  }
  async put(): Promise<void> {
    throw new Error("The deployed catalog is read-only.");
  }
  async create(): Promise<boolean> {
    throw new Error("The deployed catalog is read-only.");
  }
  async consumeMint(): Promise<boolean> {
    throw new Error("Rate limiting requires a writable record store.");
  }
}
