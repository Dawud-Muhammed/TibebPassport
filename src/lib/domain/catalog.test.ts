import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import bs58 from "bs58";
import { sampleItem, sampleMaker, sampleCooperative } from "../../../seed/demo";
import { JsonFileStore } from "../store";
import { buildStoryDocument } from "./story";
import { passportRecord } from "./catalog";

it("finds a staged story without treating its reserved address as a recorded asset", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tibeb-catalog-"));
  try {
    const store = new JsonFileStore(dir);
    const address = bs58.encode(new Uint8Array(32).fill(5));
    const doc = buildStoryDocument({
      item: sampleItem,
      maker: sampleMaker,
      cooperative: sampleCooperative(address),
      assetAddress: address,
      origin: "http://localhost:3000",
    });
    await store.put("items", sampleItem.id, sampleItem);
    await store.put("stories", sampleItem.id, doc);
    expect(
      (await passportRecord(address, store))?.item.assetAddress,
    ).toBeUndefined();
    await store.put("items", sampleItem.id, {
      ...sampleItem,
      assetAddress: address,
    });
    expect((await passportRecord(address, store))?.item.assetAddress).toBe(
      address,
    );
    expect(await passportRecord("bad", store)).toBeNull();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
