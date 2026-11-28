import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type * as CoreModule from "@metaplex-foundation/mpl-core";
import type * as StoreModule from "../store";
import { Key, MPL_CORE_PROGRAM_ID } from "@metaplex-foundation/mpl-core";
import {
  keypairIdentity,
  lamports,
  type PublicKey,
} from "@metaplex-foundation/umi";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import bs58 from "bs58";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sampleCooperative, sampleItem, sampleMaker } from "../../../seed/demo";
import { JsonFileStore, getStore } from "../store";
import { getUmi } from "./umi";
import { readPassportOnChain, registerPassport } from "./passport";

const fake = vi.hoisted(() => ({
  collections: new Map<
    string,
    { publicKey: string; updateAuthority: string }
  >(),
  assets: new Map<
    string,
    {
      owner: string;
      uri: string;
      name: string;
      updateAuthority: { type: "Collection"; address: string };
      attributes: { attributeList: { key: string; value: string }[] };
    }
  >(),
  create: vi.fn(),
  createCollection: vi.fn(),
}));

vi.mock("./umi", () => ({ getUmi: vi.fn() }));
vi.mock("../store", async (importOriginal) => ({
  ...(await importOriginal<typeof StoreModule>()),
  getStore: vi.fn(),
}));
vi.mock("@metaplex-foundation/mpl-core", async (importOriginal) => ({
  ...(await importOriginal<typeof CoreModule>()),
  create: fake.create,
  createCollection: fake.createCollection,
  deserializeCollectionV1: (raw: { publicKey: string }) =>
    fake.collections.get(raw.publicKey),
  deserializeAssetV1: (raw: { publicKey: string }) =>
    fake.assets.get(raw.publicKey),
}));

const signature = new Uint8Array(64).fill(2);
const success = { signature, result: { value: { err: null } } };
let directory: string;
let store: JsonFileStore;
let issuer: string;

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "tibeb-register-"));
  store = new JsonFileStore(directory);
  fake.assets.clear();
  fake.collections.clear();
  fake.create.mockReset();
  fake.createCollection.mockReset();
  const umi = createUmi("https://api.devnet.solana.com");
  const wallet = umi.eddsa.generateKeypair();
  issuer = wallet.publicKey;
  umi.use(keypairIdentity(wallet));
  vi.stubEnv("COOP_SECRET_KEY", bs58.encode(wallet.secretKey));
  vi.stubEnv("FORGER_SECRET_KEY", bs58.encode(wallet.secretKey));
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://localhost:3000");
  vi.stubEnv("SOLANA_CLUSTER", "devnet");
  vi.mocked(getStore).mockReturnValue(store);
  vi.mocked(getUmi).mockResolvedValue(umi);
  vi.spyOn(umi.rpc, "getAccount").mockImplementation(
    async (publicKey: PublicKey) => {
      const key = fake.assets.has(publicKey)
        ? Key.AssetV1
        : fake.collections.has(publicKey)
          ? Key.CollectionV1
          : undefined;
      if (key === undefined) return { exists: false, publicKey };
      return {
        exists: true,
        publicKey,
        data: Uint8Array.of(key),
        owner: MPL_CORE_PROGRAM_ID,
        executable: false,
        lamports: lamports(100),
      };
    },
  );
  fake.createCollection.mockImplementation(
    (
      _umi,
      input: { collection: { publicKey: string }; updateAuthority: string },
    ) => ({
      sendAndConfirm: async () => {
        fake.collections.set(input.collection.publicKey, {
          publicKey: input.collection.publicKey,
          updateAuthority: input.updateAuthority,
        });
        return success;
      },
    }),
  );
  fake.create.mockImplementation(
    (
      _umi,
      input: {
        asset: { publicKey: string };
        owner: string;
        collection: { publicKey: string };
        uri: string;
        name: string;
        plugins: [{ attributeList: { key: string; value: string }[] }];
      },
    ) => ({
      sendAndConfirm: async () => {
        fake.assets.set(input.asset.publicKey, {
          owner: input.owner,
          uri: input.uri,
          name: input.name,
          updateAuthority: {
            type: "Collection",
            address: input.collection.publicKey,
          },
          attributes: { attributeList: input.plugins[0].attributeList },
        });
        return success;
      },
    }),
  );
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { recursive: true, force: true });
});

it("confirms the collection and asset, preserves signed bytes and reuses a registration", async () => {
  const cooperative = sampleCooperative(issuer);
  const input = { item: sampleItem, maker: sampleMaker, cooperative };
  await store.put("cooperatives", cooperative.id, cooperative);
  const registration = await registerPassport(input);
  const document = await store.get("stories", sampleItem.id);
  expect(document?.tibeb.vouch?.signer).toBe(issuer);
  expect(registration.mintSignature).toBe(bs58.encode(signature));
  expect(await readPassportOnChain(registration.assetAddress)).toMatchObject({
    owner: issuer,
    collectionAddress: registration.collectionAddress,
    updateAuthority: issuer,
    attributes: {
      maker_id: sampleMaker.id,
      cooperative_id: cooperative.id,
      schema_version: "1",
    },
  });
  const retry = await registerPassport(input);
  expect(retry.assetAddress).toBe(registration.assetAddress);
  expect(retry.mintSignature).toBe(registration.mintSignature);
  expect(fake.create).toHaveBeenCalledTimes(1);
  expect(fake.createCollection).toHaveBeenCalledTimes(1);
  await expect(
    registerPassport({
      ...input,
      item: { ...sampleItem, story: { en: "Changed story." } },
    }),
  ).rejects.toThrow(/different story/);
  expect(await store.get("stories", sampleItem.id)).toEqual(document);
});

it("lets an unknown issuer own an independent collection without adding registry credentials", async () => {
  const input = {
    item: sampleItem,
    maker: sampleMaker,
    cooperative: sampleCooperative(issuer),
  };
  await expect(registerPassport(input)).rejects.toThrow(/verified cooperative/);
  const { assetAddress } = await registerPassport({ ...input, role: "forger" });
  expect(await store.list("cooperatives")).toEqual([]);
  expect(await readPassportOnChain(assetAddress)).toMatchObject({
    owner: issuer,
  });
});

it("distinguishes missing accounts from RPC outages", async () => {
  expect(await readPassportOnChain(issuer)).toBeNull();
  vi.mocked(getUmi).mockRejectedValueOnce(new Error("offline"));
  await expect(readPassportOnChain(issuer)).rejects.toThrow(/offline/);
});

it("serves each uploaded photo's exact bytes from the signed passport even after another craft is registered", async () => {
  const { submitRegistration } = await import("../security/registration");
  const { passportRecord } = await import("../domain/catalog");
  const { GET: media } = await import("@/app/api/media/[id]/route");
  const { default: sharp } = await import("sharp");
  const origin = "http://localhost:3000";
  const { firstName, region, practiceYears } = sampleMaker;
  const { title, craft, story, consent, materials, hoursToMake, priceEtb } =
    sampleItem;
  const captures = [];
  for (const background of ["gold", "green"]) {
    const bytes = await sharp({
      create: { width: 64, height: 48, channels: 3, background },
    })
      .webp()
      .toBuffer();
    const payload = {
      requestId: crypto.randomUUID(),
      vouch: true as const,
      photo: {
        contentType: "image/webp" as const,
        data: bytes.toString("base64"),
      },
      maker: { firstName, region, practiceYears },
      title,
      craft,
      story,
      consent,
      materials,
      hoursToMake,
      priceEtb,
    };
    const { assetAddress } = await submitRegistration(
      new Request(origin + "/api/items"),
      payload,
    );
    captures.push({ assetAddress, bytes });
  }
  const urls = [];
  for (const { assetAddress, bytes } of captures) {
    const record = await passportRecord(assetAddress);
    expect(record?.document.image).toBe(origin + record?.item.image);
    expect(record?.document.properties.files[0]?.uri).toBe(
      record?.document.image,
    );
    const id = record!.item.image.split("/").pop()!;
    const result = await media(new Request(origin + record!.item.image), {
      params: Promise.resolve({ id }),
    });
    expect(result.headers.get("content-type")).toBe("image/webp");
    expect(Buffer.from(await result.arrayBuffer())).toEqual(bytes);
    urls.push(record!.item.image);
  }
  expect(new Set(urls).size).toBe(2);
});
