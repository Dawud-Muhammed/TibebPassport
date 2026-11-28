import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { canonicalize } from "../src/lib/domain/canonical";
import { addressSchema } from "../src/lib/domain/schemas";
import { getPublicEnv } from "../src/lib/env-public";
import { readPassportOnChain } from "../src/lib/solana/passport";
import { JsonFileStore, type RecordStore } from "../src/lib/store";
import {
  publicPassport,
  seedIds,
  snapshotSchema,
  type CatalogStatus,
  type Evidence,
  type SeedKind,
  type Snapshot,
} from "../src/lib/store/snapshot";
import { invokedDirectly } from "./command";

type ChainReader = typeof readPassportOnChain;
type Catalog = NonNullable<Snapshot["catalog"]>;
const kinds = ["genuine", "lookalike"] as const;

async function confirmSeed(
  kind: SeedKind,
  catalog: Catalog,
  readChain: ChainReader,
) {
  const record = catalog[kind];
  const { item, digest } = publicPassport(
    kind,
    record,
    catalog.origin,
    catalog.listed,
  );
  const chain = await readChain(record.asset);
  if (
    !chain ||
    chain.address !== record.asset ||
    chain.collectionAddress !== record.collection ||
    chain.updateAuthority !== record.issuer ||
    chain.uri !== catalog.origin + "/api/metadata/" + item.id ||
    chain.name !== item.title.en ||
    chain.attributes.schema_version !== "1" ||
    chain.attributes.story_sha256 !== digest ||
    chain.attributes.maker_id !== item.makerId ||
    chain.attributes.cooperative_id !== item.cooperativeId ||
    chain.attributes.craft !== item.craft.en
  ) {
    throw new Error(
      "The confirmed Devnet passport does not match its frozen seed and production origin.",
    );
  }
}

export async function checkCatalog(
  input: unknown,
  origin: string,
  readChain: ChainReader = readPassportOnChain,
) {
  const snapshot = snapshotSchema.parse(input);
  if (!snapshot.catalog || snapshot.catalog.status !== "confirmed")
    throw new Error("No confirmed seed catalog is bundled.");
  if (snapshot.catalog.origin !== origin)
    throw new Error("The catalog uses a different production origin.");
  await Promise.all(
    kinds.map((kind) => confirmSeed(kind, snapshot.catalog!, readChain)),
  );
  return snapshot;
}

async function readSeed(
  kind: SeedKind,
  origin: string,
  store: RecordStore,
  status: CatalogStatus,
) {
  const id = seedIds[kind];
  const [item, document] = await Promise.all([
    store.get("items", id),
    store.get("stories", id),
  ]);
  const missing =
    status === "staged" ? "No complete signed draft" : "No recorded seed";
  if (!item || !document?.tibeb.vouch) {
    throw new Error(
      `Run the production-origin seed commands first. ${missing} for ${id}.`,
    );
  }
  if (
    status === "staged" &&
    (item.assetAddress || item.collectionAddress || item.mintSignature)
  ) {
    throw new Error(
      "Staging requires an unrecorded signed draft for each example. Use catalog:export for confirmed records.",
    );
  }
  const storyUrl = new URL(document.external_url);
  const address =
    status === "staged"
      ? storyUrl.pathname.match(/^\/p\/([^/]+)$/)?.[1]
      : item.assetAddress;
  const collection =
    status === "staged"
      ? document.tibeb.cooperative.collectionAddress
      : item.collectionAddress;
  if (!address || !collection) {
    throw new Error(
      `Run the production-origin seed commands first. ${missing} for ${id}.`,
    );
  }
  const record: Evidence = {
    asset: addressSchema.parse(address),
    collection: addressSchema.parse(collection),
    issuer: document.tibeb.cooperative.wallet,
    vouch: document.tibeb.vouch.signature,
  };
  const expected = publicPassport(kind, record, origin, item.listed, status);
  const sourceItem = { ...item };
  delete sourceItem.mintSignature;
  // The genuine seed is submitted as listed. A draft stays unavailable in the public projection.
  const expectedSource = {
    ...expected.item,
    listed: kind === "genuine" && item.listed,
  };
  if (
    canonicalize(document) !== canonicalize(expected.document) ||
    canonicalize(sourceItem) !== canonicalize(expectedSource)
  ) {
    throw new Error(
      "Only the canonical frozen sample and lookalike can be exported.",
    );
  }
  const registry = await store.get("cooperatives", item.cooperativeId);
  if (kind === "genuine") {
    if (
      registry?.wallet !== record.issuer ||
      registry.status !== "verified" ||
      (registry.collectionAddress &&
        registry.collectionAddress !== record.collection)
    ) {
      throw new Error(
        "The genuine seed needs its verified cooperative registry entry.",
      );
    }
  } else if (registry?.status === "verified") {
    throw new Error("The lookalike must not be verified by the registry.");
  }
  return { record, listed: item.listed };
}

async function assembleCatalog(
  origin: string,
  store: RecordStore,
  status: CatalogStatus,
) {
  if (new URL(origin).protocol !== "https:")
    throw new Error("Use an HTTPS production origin.");
  const [genuine, lookalike] = await Promise.all(
    kinds.map((kind) => readSeed(kind, origin, store, status)),
  );
  return snapshotSchema.parse({
    version: 1,
    catalog: {
      origin,
      status,
      genuine: genuine!.record,
      lookalike: lookalike!.record,
      listed: status === "confirmed" && genuine!.listed,
    },
  });
}

export function stageCatalog(origin: string, store: RecordStore) {
  return assembleCatalog(origin, store, "staged");
}

export async function exportCatalog(
  origin: string,
  store: RecordStore,
  readChain: ChainReader = readPassportOnChain,
) {
  return checkCatalog(
    await assembleCatalog(origin, store, "confirmed"),
    origin,
    readChain,
  );
}

if (invokedDirectly(import.meta.url)) {
  const run = async () => {
    const args = process.argv.slice(2);
    if (args.length !== 1 || !["export", "check", "stage"].includes(args[0]!)) {
      throw new Error(
        "Use pnpm catalog:stage, pnpm catalog:export or pnpm catalog:check.",
      );
    }
    const origin = getPublicEnv().NEXT_PUBLIC_APP_URL;
    const destination = fileURLToPath(
      new URL("../seed/catalog.json", import.meta.url),
    );
    if (args[0] === "check") {
      await checkCatalog(
        JSON.parse(await readFile(destination, "utf8")) as unknown,
        origin,
      );
    } else {
      const store = new JsonFileStore(process.env.TIBEB_DATA_DIR);
      if (args[0] === "stage") {
        const existing = snapshotSchema.parse(
          JSON.parse(await readFile(destination, "utf8")) as unknown,
        );
        if (existing.catalog?.status === "confirmed")
          throw new Error(
            "A confirmed catalog cannot be replaced with staged stories.",
          );
      }
      const snapshot =
        args[0] === "stage"
          ? await stageCatalog(origin, store)
          : await exportCatalog(origin, store);
      const temp = destination + "." + randomUUID() + ".tmp";
      try {
        await writeFile(temp, canonicalize(snapshot) + "\n", { flag: "wx" });
        await rename(temp, destination);
      } finally {
        await rm(temp, { force: true });
      }
    }
    console.log(
      args[0] === "stage"
        ? "Both signed public draft stories matched the frozen templates. Recording on Solana is pending."
        : "Both public seed passports matched their signed stories and confirmed Devnet accounts.",
    );
  };
  run().catch((err: unknown) => {
    // Source-validation errors can include input values. Only report fixed, local diagnostics.
    const message = err instanceof Error ? err.message : "";
    const safe = [
      "Run the production-origin seed commands first.",
      "Staging requires",
      "A confirmed catalog",
      "No confirmed seed catalog",
      "Use pnpm catalog:",
      "Use an HTTPS production origin.",
      "The catalog uses a different production origin.",
      "The confirmed Devnet passport",
      "The frozen seed story",
      "Only the canonical frozen sample",
      "The genuine seed needs",
      "The lookalike must not",
    ];
    console.error(
      safe.some((prefix) => message.startsWith(prefix))
        ? message
        : "Catalog validation failed. Check the configured origin, records and Devnet RPC.",
    );
    process.exitCode = 1;
  });
}
