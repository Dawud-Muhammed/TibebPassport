import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { publicKey } from "@metaplex-foundation/umi";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { sampleCooperative, sampleItem, sampleMaker } from "../seed/demo";
import { hashStoryDocument } from "../src/lib/domain/canonical";
import { buildStoryDocument } from "../src/lib/domain/story";
import { signVouch, vouchMessage } from "../src/lib/domain/vouch";
import type { readPassportOnChain } from "../src/lib/solana/passport";
import {
  getStore,
  JsonFileStore,
  UpstashRestStore,
  type RecordStore,
} from "../src/lib/store";
import {
  seedIds,
  SnapshotStore,
  snapshotSchema,
} from "../src/lib/store/snapshot";
import { checkCatalog, exportCatalog, stageCatalog } from "./catalog";
import { passportRecord } from "../src/lib/domain/catalog";

const origin = "https://sample.example";
const fixtureChain = new Map<
  string,
  Awaited<ReturnType<typeof readPassportOnChain>>
>();
const chain = vi.fn<typeof readPassportOnChain>(
  async (address) => fixtureChain.get(address) ?? null,
);
let directory: string;
let store: JsonFileStore;

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "tibeb-catalog-"));
  store = new JsonFileStore(directory);
  for (const [i, kind] of (["genuine", "lookalike"] as const).entries()) {
    const pair = nacl.sign.keyPair();
    const wallet = bs58.encode(pair.publicKey);
    const asset = bs58.encode(new Uint8Array(32).fill(i + 1));
    const collection = bs58.encode(new Uint8Array(32).fill(i + 8));
    const coop = {
      ...sampleCooperative(wallet),
      collectionAddress: collection,
    };
    if (kind === "lookalike") {
      coop.id = "lookalike-weavers";
      coop.status = "pending";
    } else {
      await store.put("cooperatives", coop.id, coop);
    }
    const item = {
      ...sampleItem,
      id: seedIds[kind],
      cooperativeId: coop.id,
      listed: kind === "genuine",
      assetAddress: asset,
      collectionAddress: collection,
    };
    const document = buildStoryDocument({
      item,
      maker: sampleMaker,
      cooperative: coop,
      assetAddress: asset,
      origin,
    });
    const digest = hashStoryDocument(document);
    document.tibeb.vouch = signVouch(
      vouchMessage(asset, digest, sampleMaker.id),
      pair.secretKey,
    );
    await store.put("items", item.id, item);
    await store.put("stories", item.id, document);
    fixtureChain.set(asset, {
      address: asset,
      collectionAddress: collection,
      owner: asset,
      updateAuthority: publicKey(wallet),
      name: item.title.en,
      uri: origin + "/api/metadata/" + item.id,
      attributes: {
        craft: item.craft.en,
        schema_version: "1",
        story_sha256: digest,
        cooperative_id: coop.id,
        maker_id: sampleMaker.id,
      },
    });
  }
  await store.put("items", "private-draft", {
    ...sampleItem,
    id: "private-draft",
  });
});
afterAll(async () => {
  await rm(directory, { recursive: true, force: true });
});

it("exports only the two fixed signed stories and reconstructs their metadata bytes", async () => {
  const snapshot = await exportCatalog(origin, store, chain);
  const projected: RecordStore = new SnapshotStore(origin, snapshot);
  for (const id of Object.values(seedIds)) {
    expect(await projected.get("stories", id)).toEqual(
      await store.get("stories", id),
    );
  }
  expect(await projected.list("cooperatives")).toHaveLength(1);
  expect(await projected.get("items", "private-draft")).toBeNull();
  expect(await projected.list("receipts")).toEqual([]);
  expect(await projected.list("registrations")).toEqual([]);
  expect(snapshotSchema.safeParse({ ...snapshot, secrets: true }).success).toBe(
    false,
  );
  await expect(
    projected.put("makers", sampleMaker.id, sampleMaker),
  ).rejects.toThrow(/read-only/);
  await expect(
    projected.create("makers", sampleMaker.id, sampleMaker),
  ).rejects.toThrow(/read-only/);
  await expect(
    projected.consumeMint("client", 3, 25, Date.now()),
  ).rejects.toThrow(/writable/);
  expect(
    await new SnapshotStore("https://other.example", snapshot).list("items"),
  ).toEqual([]);
});

it("rejects a stale origin, unavailable asset, mismatched digest and edited vouch", async () => {
  const snapshot = await exportCatalog(origin, store, chain);
  await expect(
    checkCatalog(snapshot, "https://other.example", chain),
  ).rejects.toThrow(/origin/);
  await expect(
    checkCatalog(snapshot, origin, async () => null),
  ).rejects.toThrow(/confirmed/);
  await expect(
    checkCatalog(snapshot, origin, async (address) => ({
      ...fixtureChain.get(address)!,
      attributes: { story_sha256: "f".repeat(64) },
    })),
  ).rejects.toThrow(/confirmed/);
  const tampered = structuredClone(snapshot);
  tampered.catalog!.genuine.vouch = tampered.catalog!.lookalike.vouch;
  await expect(checkCatalog(tampered, origin, chain)).rejects.toThrow(/vouch/);
});

it("rejects drafts and empty catalogs for deployment validation", async () => {
  await expect(
    exportCatalog(origin, new JsonFileStore(join(directory, "empty")), chain),
  ).rejects.toThrow(/No recorded seed/);
  await expect(
    checkCatalog({ version: 1, catalog: null }, origin, chain),
  ).rejects.toThrow(/No confirmed/);
});

it("selects the local, writable hosted, and bundled read-only stores independently", async () => {
  expect(getStore({ TIBEB_DATA_DIR: directory })).toBeInstanceOf(JsonFileStore);
  expect(
    getStore({
      VERCEL: "1",
      UPSTASH_REDIS_REST_URL: "https://example.com",
      UPSTASH_REDIS_REST_TOKEN: "example",
    }),
  ).toBeInstanceOf(UpstashRestStore);
  expect(getStore({ VERCEL: "1" })).toBeInstanceOf(SnapshotStore);
});

it("publishes canonical signed drafts at their actual addresses without a recorded item, listing or chain confirmation", async () => {
  const drafts = new JsonFileStore(join(directory, "drafts"));
  const coop = await store.get("cooperatives", sampleItem.cooperativeId);
  await drafts.put("cooperatives", sampleItem.cooperativeId, coop!);
  for (const id of Object.values(seedIds)) {
    const item = { ...(await store.get("items", id))! };
    delete item.assetAddress;
    delete item.collectionAddress;
    await drafts.put("items", id, item);
    await drafts.put("stories", id, (await store.get("stories", id))!);
  }
  const snapshot = await stageCatalog(origin, drafts);
  expect(snapshot.catalog).toMatchObject({ status: "staged", listed: false });
  const projected = new SnapshotStore(origin, snapshot);
  for (const kind of ["genuine", "lookalike"] as const) {
    const id = seedIds[kind],
      address = snapshot.catalog![kind].asset;
    const record = await passportRecord(address, projected);
    expect(record?.document).toEqual(await drafts.get("stories", id));
    expect(record?.item.listed).toBe(false);
    expect(record?.item).not.toHaveProperty("assetAddress");
    expect(record?.item).not.toHaveProperty("collectionAddress");
    expect(record?.item).not.toHaveProperty("mintSignature");
  }
  const check = vi.fn<typeof readPassportOnChain>();
  await expect(checkCatalog(snapshot, origin, check)).rejects.toThrow(
    /No confirmed seed catalog/,
  );
  expect(check).not.toHaveBeenCalled();
  await expect(exportCatalog(origin, drafts, check)).rejects.toThrow(
    /No recorded seed/,
  );
  await expect(stageCatalog("https://other.example", drafts)).rejects.toThrow(
    /vouch/,
  );
  await expect(stageCatalog(origin, store)).rejects.toThrow(
    /unrecorded signed draft/,
  );
  const doc = (await drafts.get("stories", seedIds.genuine))!;
  doc.description += " Edited.";
  await drafts.put("stories", seedIds.genuine, doc);
  await expect(stageCatalog(origin, drafts)).rejects.toThrow(
    /canonical frozen sample/,
  );
});
