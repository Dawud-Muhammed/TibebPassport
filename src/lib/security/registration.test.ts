import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sampleCooperative, sampleItem, sampleMaker } from "../../../seed/demo";
import type * as StoreModule from "../store";
import { JsonFileStore } from "../store";
import { readPassportOnChain, registerPassport } from "../solana/passport";
import { POST as register } from "@/app/api/items/route";
import { POST as list } from "@/app/api/items/[id]/listing/route";
import { POST as login } from "@/app/api/coop/session/route";
import { coopSessionCookie, hasCoopAccess } from "./session";

let store: JsonFileStore;
vi.mock("../store", async (importOriginal) => ({
  ...(await importOriginal<typeof StoreModule>()),
  getStore: () => store,
}));
vi.mock("../solana/keys", () => ({ walletAddress: () => "1".repeat(32) }));
vi.mock("../solana/passport", () => ({
  registerPassport: vi.fn(),
  readPassportOnChain: vi.fn(),
}));

let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "tibeb-registration-"));
  store = new JsonFileStore(directory);
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://example.org");
  vi.stubEnv("COOP_ACCESS_CODE", "");
  vi.stubEnv("MINT_LIMIT_PER_HOUR", "1");
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  await rm(directory, { recursive: true, force: true });
});

function body() {
  const { title, craft, materials, hoursToMake, priceEtb, story, consent } =
    sampleItem;
  const { firstName, practiceYears, region } = sampleMaker;
  return {
    requestId: randomUUID(),
    maker: { firstName, practiceYears, region },
    title,
    craft,
    materials,
    hoursToMake,
    priceEtb,
    story,
    consent,
    vouch: true,
    photo: "sample",
  };
}
function request(data: unknown) {
  return new Request("https://example.org/api/items", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "https://example.org",
    },
    body: JSON.stringify(data),
  });
}

it("resumes the original registration after an RPC failure without charging another slot", async () => {
  const submission = body();
  vi.mocked(registerPassport)
    .mockRejectedValueOnce(new Error("RPC unavailable"))
    .mockResolvedValue({
      assetAddress: "asset",
      collectionAddress: "collection",
      assetExplorer: "asset-url",
      collectionExplorer: "collection-url",
      mintSignature: undefined,
      collectionSignature: undefined,
      transactionExplorer: undefined,
    });
  expect((await register(request(submission))).status).toBe(503);
  expect((await register(request(submission))).status).toBe(201);
  expect((await register(request({ ...submission, priceEtb: 5 }))).status).toBe(
    409,
  );
  expect(
    (await register(request({ ...submission, requestId: randomUUID() })))
      .status,
  ).toBe(429);
  expect(registerPassport).toHaveBeenCalledTimes(2);
});

it("only accepts consented and explicitly vouched crafts under the configured issuer", async () => {
  const draft = body();
  for (const extra of [
    { listed: true },
    { cooperative: { status: "verified", wallet: "mine" } },
    { assetAddress: "mine" },
    { vouch: false },
    { consent: { granted: false, at: draft.consent.at } },
  ]) {
    expect((await register(request({ ...draft, ...extra }))).status).toBe(400);
  }
  const padded = request({
    ...draft,
    photo: { contentType: "image/webp", data: "a".repeat(230000) },
  });
  expect((await register(padded)).status).toBe(413);
  expect(registerPassport).not.toHaveBeenCalled();
});

it("keeps saved maker data intact when a new-maker identifier collides", async () => {
  const data = body(),
    id = `maker-${data.requestId}`;
  await store.put("makers", id, { ...sampleMaker, id, practiceYears: 89 });
  expect((await register(request(data))).status).toBe(409);
  expect((await store.get("makers", id))?.practiceYears).toBe(89);
  expect(registerPassport).not.toHaveBeenCalled();
});

it("enforces the cookie gate and rejects forgery or a rotated access code", async () => {
  vi.stubEnv("COOP_ACCESS_CODE", "test-code");
  vi.stubEnv("SESSION_SECRET", "session-key-for-coop-integration-test-only");
  expect((await register(request(body()))).status).toBe(401);
  expect((await login(request({ code: "wrong" }))).status).toBe(401);
  const response = await login(request({ code: "test-code" }));
  const header = response.headers.get("set-cookie") ?? "";
  for (const flag of ["HttpOnly", "SameSite=Lax", "Secure", "Path=/"])
    expect(header).toContain(flag);
  const token = header.split(";")[0]?.slice(coopSessionCookie.length + 1);
  expect(await hasCoopAccess(token)).toBe(true);
  expect(await hasCoopAccess(`${token}tampered`)).toBe(false);
  vi.stubEnv("COOP_ACCESS_CODE", "changed");
  expect(await hasCoopAccess(token)).toBe(false);
});

it("lists only a recorded craft that the cooperative still holds", async () => {
  const address = "1".repeat(32);
  const id = sampleItem.id,
    params = Promise.resolve({ id });
  await store.put("cooperatives", "entoto-weavers", sampleCooperative(address));
  await store.put("items", id, sampleItem);
  expect((await list(request({ listed: true }), { params })).status).toBe(409);
  await store.put("items", id, {
    ...sampleItem,
    assetAddress: address,
    collectionAddress: address,
  });
  vi.mocked(readPassportOnChain).mockResolvedValue(null);
  expect((await list(request({ listed: true }), { params })).status).toBe(409);
  vi.mocked(readPassportOnChain).mockResolvedValue({
    address,
    owner: address,
    collectionAddress: address,
    updateAuthority: address as NonNullable<
      Awaited<ReturnType<typeof readPassportOnChain>>
    >["updateAuthority"],
    uri: "https://example.org/metadata",
    name: "Scarf",
    attributes: {},
  });
  expect((await list(request({ listed: true }), { params })).status).toBe(200);
  expect((await store.get("items", id))?.listed).toBe(true);
  expect((await list(request({ listed: false }), { params })).status).toBe(200);
  expect((await store.get("items", id))?.listed).toBe(false);
});
