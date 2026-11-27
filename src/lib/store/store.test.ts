import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sampleCooperative, sampleItem, sampleMaker } from "../../../seed/demo";
import { buildStoryDocument } from "../domain/story";
import { JsonFileStore, UpstashRestStore, getStore } from ".";
import type { RecordStore } from ".";
import { fakeRest } from "./fake-rest.test-helper";

const address = "1".repeat(32);
const signature = "1".repeat(64);
const cooperative = sampleCooperative(address);
const story = buildStoryDocument({
  item: sampleItem,
  maker: sampleMaker,
  cooperative,
  origin: "https://example.org",
  assetAddress: address,
});
const receipt = {
  signature,
  assetAddress: address,
  itemId: sampleItem.id,
  buyer: address,
  cooperativeWallet: address,
  treasuryWallet: address,
  priceLamports: 100,
  commissionLamports: 5,
  priceEtb: 10,
  soldAt: "2026-11-27T00:00:00Z",
};
const media = {
  contentType: "image/webp" as const,
  data: "UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA",
};

describe.each(["json", "upstash"] as const)("%s RecordStore", (driver) => {
  let store: RecordStore;
  let close: () => Promise<unknown>;
  beforeAll(async () => {
    if (driver === "json") {
      const dir = await mkdtemp(join(tmpdir(), "tibeb-store-"));
      store = new JsonFileStore(dir);
      close = () => rm(dir, { recursive: true, force: true });
      return;
    }
    const url = process.env.UPSTASH_REDIS_REST_URL,
      token = process.env.UPSTASH_REDIS_REST_TOKEN;
    const namespace = `tibeb-contract:${randomUUID()}`;
    if (url && token) {
      store = new UpstashRestStore(url, token, namespace);
      close = async () => {
        const keys = [
          "items",
          "makers",
          "cooperatives",
          "stories",
          "receipts",
          "media",
        ].map((table) => `{${namespace}}:${table}`);
        const result = await fetch(url, {
          method: "POST",
          headers: { authorization: `Bearer ${token}` },
          body: JSON.stringify(["DEL", ...keys]),
        });
        expect(result.ok).toBe(true);
      };
    } else {
      const fake = await fakeRest();
      store = new UpstashRestStore(fake.url, fake.token, namespace);
      close = fake.close;
    }
  });
  afterAll(async () => {
    await close?.();
  });

  it("round trips public content, media and receipts and preserves empty reads", async () => {
    expect(await store.get("items", "missing")).toBeNull();
    expect(await store.list("receipts")).toEqual([]);
    await store.put("cooperatives", cooperative.id, cooperative);
    await store.put("makers", sampleMaker.id, sampleMaker);
    await store.put("items", sampleItem.id, sampleItem);
    await store.put("stories", sampleItem.id, story);
    await store.put("media", "photo-test", media);
    await store.put("receipts", signature, receipt);
    expect(await store.get("cooperatives", cooperative.id)).toEqual(
      cooperative,
    );
    expect(await store.get("makers", sampleMaker.id)).toEqual(sampleMaker);
    expect(await store.get("items", sampleItem.id)).toEqual(sampleItem);
    expect(await store.get("stories", sampleItem.id)).toEqual(story);
    expect(await store.get("media", "photo-test")).toEqual(media);
    expect(await store.get("receipts", signature)).toEqual(receipt);
    expect(await store.list("items")).toContainEqual(sampleItem);
    await store.put("items", sampleItem.id, { ...sampleItem, listed: true });
    expect((await store.get("items", sampleItem.id))?.listed).toBe(true);
  });

  it("elects one first writer and preserves its original record on retry", async () => {
    const key = "concurrent";
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        store.create("makers", key, {
          ...sampleMaker,
          id: key,
          practiceYears: i,
        }),
      ),
    );
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await store.get("makers", key))?.practiceYears).toBe(
      results.indexOf(true),
    );
    expect(await store.create("makers", key, sampleMaker)).toBe(false);
  });

  it("enforces hourly and daily limits together without charging rejected attempts", async () => {
    const midnight = Date.UTC(2026, 10, 27);
    const requests = await Promise.all(
      Array.from({ length: 8 }, () =>
        store.consumeMint("ip-one", 2, 4, midnight),
      ),
    );
    expect(requests.filter(Boolean)).toHaveLength(2);
    expect(await store.consumeMint("ip-two", 2, 4, midnight)).toBe(true);
    expect(await store.consumeMint("ip-one", 2, 4, midnight + 3_600_000)).toBe(
      true,
    );
    expect(
      await store.consumeMint("ip-three", 2, 4, midnight + 3_600_000),
    ).toBe(false);
    expect(await store.consumeMint("ip-one", 2, 4, midnight + 86_400_000)).toBe(
      true,
    );
  });

  it("counts concurrent retries once and keeps login and mint quotas independent", async () => {
    const now = Date.UTC(2027, 1, 10),
      ticket = { reservation: "same-registration" };
    const retries = await Promise.all(
      Array.from({ length: 5 }, () =>
        store.consumeMint("retry-ip", 1, 1, now, ticket),
      ),
    );
    expect(retries.every(Boolean)).toBe(true);
    expect(
      await store.consumeMint("retry-ip", 1, 1, now, {
        reservation: "another",
      }),
    ).toBe(false);
    expect(
      await store.consumeMint("retry-ip", 1, 1, now, { scope: "login" }),
    ).toBe(true);
  });

  it("rejects malformed media, invalid keys and undeclared fields before persistence", async () => {
    await expect(
      store.put("media", "image", { ...media, data: "bm90LWFuLWltYWdl" }),
    ).rejects.toThrow();
    await expect(
      store.put("media", "oversized", { ...media, data: "A".repeat(200_004) }),
    ).rejects.toThrow();
    await expect(
      store.put("makers", "../outside", sampleMaker),
    ).rejects.toThrow();
    const invalid = { ...sampleMaker, internal: "private" };
    await expect(store.put("makers", "invalid", invalid)).rejects.toThrow();
  });
});

it("selects the configured driver", () => {
  expect(getStore({})).toBeInstanceOf(JsonFileStore);
  expect(
    getStore({
      UPSTASH_REDIS_REST_URL: "https://example.org",
      UPSTASH_REDIS_REST_TOKEN: "unit",
    }),
  ).toBeInstanceOf(UpstashRestStore);
});
