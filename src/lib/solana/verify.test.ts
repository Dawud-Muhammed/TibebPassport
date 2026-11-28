import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { publicKey } from "@metaplex-foundation/umi";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sampleCooperative, sampleItem, sampleMaker } from "../../../seed/demo";
import { hashStoryDocument } from "../domain/canonical";
import { buildStoryDocument } from "../domain/story";
import { signVouch, vouchMessage } from "../domain/vouch";
import { fetchStoryText } from "../security/story-fetch";
import type * as FetchModule from "../security/story-fetch";
import { JsonFileStore, getStore } from "../store";
import type * as StoreModule from "../store";
import { readPassportOnChain } from "./passport";
import { invalidateVerification, verifyPassport } from "./verify";

vi.mock("./passport", () => ({ readPassportOnChain: vi.fn() }));
vi.mock("../security/story-fetch", async (actual) => ({
  ...(await actual<typeof FetchModule>()),
  fetchStoryText: vi.fn(),
}));
vi.mock("../store", async (actual) => ({
  ...(await actual<typeof StoreModule>()),
  getStore: vi.fn(),
}));

const origin = "https://passport.example";
const address = bs58.encode(nacl.sign.keyPair().publicKey);
const collectionAddress = bs58.encode(nacl.sign.keyPair().publicKey);
const issuer = nacl.sign.keyPair();
const coop = sampleCooperative(bs58.encode(issuer.publicKey));
const story = buildStoryDocument({
  item: sampleItem,
  maker: sampleMaker,
  cooperative: coop,
  origin,
  assetAddress: address,
});
const digest = hashStoryDocument(story);
const signed = {
  ...story,
  tibeb: {
    ...story.tibeb,
    vouch: signVouch(
      vouchMessage(address, digest, sampleMaker.id),
      issuer.secretKey,
    ),
  },
};
const asset = {
  address,
  collectionAddress,
  owner: coop.wallet,
  updateAuthority: publicKey(coop.wallet),
  uri: origin + "/api/metadata/" + sampleItem.id,
  name: sampleItem.title.en,
  attributes: {
    schema_version: "1",
    craft: sampleItem.craft.en,
    story_sha256: digest,
    cooperative_id: coop.id,
    maker_id: sampleMaker.id,
  },
};
let directory: string;
let store: JsonFileStore;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "tibeb-verify-"));
  store = new JsonFileStore(directory);
  await store.put("cooperatives", coop.id, coop);
  vi.mocked(getStore).mockReturnValue(store);
  vi.mocked(readPassportOnChain).mockResolvedValue(asset);
  vi.mocked(fetchStoryText).mockResolvedValue(JSON.stringify(signed));
  vi.stubEnv("NEXT_PUBLIC_APP_URL", origin);
  invalidateVerification(address);
});
afterEach(async () => {
  await rm(directory, { recursive: true, force: true });
  vi.unstubAllEnvs();
});
it("passes all four checks with a matching registered issuer and signed original story", async () => {
  const report = await verifyPassport(address);
  expect(report.verdict).toBe("verified");
  expect(
    report.checks.every((c) => c.status === "pass" && c.explanation.am),
  ).toBe(true);
  expect(report.proof).toMatchObject({
    storedHash: digest,
    computedHash: digest,
    collectionAddress,
    metadataUri: asset.uri,
  });
  expect(report.owner).toBe(coop.wallet);
});
it("rechecks the signature on successive views of the same story", async () => {
  const check = vi.spyOn(nacl.sign.detached, "verify");
  try {
    expect((await verifyPassport(address)).verdict).toBe("verified");
    expect((await verifyPassport(address)).verdict).toBe("verified");
    expect(check).toHaveBeenCalledTimes(2);
  } finally {
    check.mockRestore();
  }
});
it("detects changes that text normalization would otherwise conceal, even after a verified view", async () => {
  await verifyPassport(address);
  vi.mocked(fetchStoryText).mockResolvedValue(
    JSON.stringify({ ...signed, description: story.description + " " }),
  );
  const report = await verifyPassport(address);
  expect(report.verdict).toBe("unverified");
  expect(report.checks).toContainEqual(
    expect.objectContaining({ id: "story_untampered", status: "fail" }),
  );
});
it("requires the issuer's actual signature", async () => {
  const other = nacl.sign.keyPair();
  vi.mocked(fetchStoryText).mockResolvedValue(
    JSON.stringify({
      ...story,
      tibeb: {
        ...story.tibeb,
        vouch: signVouch(
          vouchMessage(address, digest, sampleMaker.id),
          other.secretKey,
        ),
      },
    }),
  );
  const report = await verifyPassport(address);
  expect(report.verdict).toBe("unverified");
  expect(report.checks).toContainEqual(
    expect.objectContaining({ id: "vouch_signature", status: "fail" }),
  );
});
it("requires a currently verified registry entry independently of the signature", async () => {
  await verifyPassport(address);
  await store.put("cooperatives", coop.id, { ...coop, status: "pending" });
  const report = await verifyPassport(address);
  expect(report.verdict).toBe("unverified");
  expect(report.checks).toContainEqual(
    expect.objectContaining({ id: "issuer_verified", status: "fail" }),
  );
});
it("distinguishes a missing asset from a disconnected RPC and drops a previous verified verdict", async () => {
  await verifyPassport(address);
  vi.mocked(readPassportOnChain).mockRejectedValueOnce(new Error("offline"));
  expect(await verifyPassport(address)).toMatchObject({
    verdict: "unavailable",
    owner: null,
  });
  vi.mocked(readPassportOnChain).mockResolvedValueOnce(null);
  const missing = await verifyPassport(address);
  expect(missing.verdict).toBe("unverified");
  expect(missing.checks[0]?.status).toBe("fail");
});
