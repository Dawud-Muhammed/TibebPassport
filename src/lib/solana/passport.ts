// Node's signing primitives keep this module out of browser builds.
import { createHmac } from "node:crypto";
import {
  create,
  createCollection,
  deserializeAssetV1,
  deserializeCollectionV1,
  Key,
  MPL_CORE_PROGRAM_ID,
} from "@metaplex-foundation/mpl-core";
import {
  createSignerFromKeypair,
  publicKey,
  type PublicKey,
  type TransactionBuilder,
  type Umi,
} from "@metaplex-foundation/umi";
import bs58 from "bs58";
import { z } from "zod";
import { hashStoryDocument } from "../domain/canonical";
import {
  addressSchema,
  craftItemSchema,
  signatureSchema,
} from "../domain/schemas";
import { buildStoryDocument } from "../domain/story";
import type { Cooperative, CraftItem, Maker } from "../domain/types";
import { signVouch, verifyVouch, vouchMessage } from "../domain/vouch";
import { readServerEnv } from "../env-schema";
import { getStore } from "../store";
import { explorerAddress, explorerTx } from "./explorer";
import { loadSecret } from "./keys";
import { getMarketplaceIssuer } from "./marketplace-issuer";
import { getUmi } from "./umi";

import type { RegistrationStep } from "../domain/registration-events";

type RegisterInput = {
  onProgress?: (step: RegistrationStep) => void;
  item: CraftItem;
  maker: Maker;
  cooperative: Cooperative;
  role?: "coop" | "forger" | "marketplace";
};

function deriveSigner(
  umi: Umi,
  secret: Uint8Array,
  purpose: string,
  ...parts: string[]
) {
  const seed = createHmac("sha256", secret)
    .update(JSON.stringify(["tibeb:core:v1", purpose, ...parts]))
    .digest();
  return createSignerFromKeypair(umi, umi.eddsa.createKeypairFromSeed(seed));
}

async function readCollection(umi: Umi, key: PublicKey) {
  const raw = await umi.rpc.getAccount(key, { commitment: "confirmed" });
  if (
    !raw.exists ||
    raw.owner !== MPL_CORE_PROGRAM_ID ||
    raw.data[0] !== Key.CollectionV1
  )
    return null;
  return deserializeCollectionV1(raw);
}

async function readAsset(umi: Umi, key: PublicKey) {
  const raw = await umi.rpc.getAccount(key, { commitment: "confirmed" });
  if (
    !raw.exists ||
    raw.owner !== MPL_CORE_PROGRAM_ID ||
    raw.data[0] !== Key.AssetV1
  )
    return null;
  return deserializeAssetV1(raw);
}

export async function readPassportOnChain(address: string) {
  const key = publicKey(addressSchema.parse(address));
  const umi = await getUmi();
  const asset = await readAsset(umi, key);
  if (!asset) return null;
  const collectionAddress =
    asset.updateAuthority.type === "Collection"
      ? (asset.updateAuthority.address ?? null)
      : null;
  const collection = collectionAddress
    ? await readCollection(umi, collectionAddress)
    : null;
  const attributes: Record<string, string> = Object.fromEntries(
    (asset.attributes?.attributeList ?? []).map((pair) => [
      pair.key,
      pair.value,
    ]),
  );
  return {
    address,
    owner: String(asset.owner),
    collectionAddress: collectionAddress ? String(collectionAddress) : null,
    updateAuthority: collection?.updateAuthority ?? null,
    uri: asset.uri,
    name: asset.name,
    attributes,
  };
}

async function confirmed(umi: Umi, builder: TransactionBuilder) {
  const receipt = await builder.sendAndConfirm(umi, {
    confirm: { commitment: "confirmed" },
  });
  if (receipt.result.value.err !== null)
    throw new Error("Devnet did not confirm the registration.");
  return bs58.encode(receipt.signature);
}

async function findMintSignature(umi: Umi, asset: PublicKey) {
  // Recover from termination after confirmation but before the store write.
  const history = z
    .array(z.object({ signature: signatureSchema, err: z.unknown() }))
    .parse(
      await umi.rpc.call<unknown>("getSignaturesForAddress", [
        asset,
        { limit: 20, commitment: "confirmed" },
      ]),
    );
  for (const entry of history.reverse()) {
    if (entry.err !== null) continue;
    const tx = await umi.rpc.getTransaction(bs58.decode(entry.signature), {
      commitment: "confirmed",
    });
    if (!tx || tx.meta.err) continue;
    const isMint = tx.message.instructions.some((ix) => {
      const first = ix.accountIndexes[0];
      return (
        first !== undefined &&
        tx.message.accounts[ix.programIndex] === MPL_CORE_PROGRAM_ID &&
        tx.message.accounts[first] === asset &&
        ix.data[0] === 20
      ); // Core CreateV2 discriminator.
    });
    if (isMint) return entry.signature;
  }
}

export async function registerPassport({
  item: submitted,
  maker,
  cooperative,
  role = "coop",
  onProgress,
}: RegisterInput) {
  const item = craftItemSchema.parse(submitted);
  const env = readServerEnv(process.env);
  const { umi, secret } =
    role === "marketplace"
      ? await getMarketplaceIssuer(cooperative.id)
      : { umi: await getUmi(role), secret: loadSecret(role) };
  if (umi.identity.publicKey !== cooperative.wallet)
    throw new Error("The issuer wallet does not match the cooperative.");
  const store = getStore();
  if (role !== "forger") {
    const issuer = await store.get("cooperatives", cooperative.id);
    if (issuer?.status !== "verified" || issuer.wallet !== cooperative.wallet)
      throw new Error(
        "Register the verified cooperative before recording an item.",
      );
  }
  const origin = env.NEXT_PUBLIC_APP_URL;
  const asset = deriveSigner(umi, secret, "asset", origin, item.id);
  const collection = deriveSigner(umi, secret, "collection", cooperative.id);
  const assetAddress = String(asset.publicKey);
  const collectionAddress = String(collection.publicKey);
  const mintUri = new URL(`/api/metadata/${item.id}`, origin).href;
  const unsigned = buildStoryDocument({
    item,
    maker,
    cooperative: { ...cooperative, collectionAddress },
    origin,
    assetAddress,
  });
  const digest = hashStoryDocument(unsigned);
  const message = vouchMessage(assetAddress, digest, item.makerId);
  onProgress?.("signing");
  const vouch = signVouch(message, secret);
  const document = { ...unsigned, tibeb: { ...unsigned.tibeb, vouch } };
  // The first writer freezes the bytes that the chain will commit to.
  if (!(await store.create("stories", item.id, document))) {
    const existing = await store.get("stories", item.id);
    if (
      !existing ||
      hashStoryDocument(existing) !== digest ||
      !verifyVouch(existing.tibeb.vouch, message, cooperative.wallet)
    )
      throw new Error(
        "This registration ID already belongs to a different story. Use a new ID.",
      );
  }
  await store.create("makers", maker.id, maker);
  // Lifecycle fields originate from the chain, never from submitted form data.
  const draft = {
    ...item,
    assetAddress: undefined,
    collectionAddress: undefined,
    mintSignature: undefined,
  };
  await store.create("items", item.id, draft);
  const saved = await store.get("items", item.id);
  if (
    !saved ||
    saved.priceEtb !== item.priceEtb ||
    saved.makerId !== maker.id ||
    saved.cooperativeId !== cooperative.id
  )
    throw new Error("This item ID already belongs to another registration.");

  onProgress?.("recording");
  let onChainCollection = await readCollection(umi, collection.publicKey);
  let collectionSignature: string | undefined;
  if (!onChainCollection) {
    try {
      collectionSignature = await confirmed(
        umi,
        createCollection(umi, {
          collection,
          updateAuthority: umi.identity.publicKey,
          name: cooperative.name.en,
          uri: "",
        }),
      );
    } catch (error) {
      // A concurrent writer may have created this deterministic address.
      if (!(await readCollection(umi, collection.publicKey))) throw error;
    }
    onChainCollection = await readCollection(umi, collection.publicKey);
  }
  if (onChainCollection?.updateAuthority !== umi.identity.publicKey)
    throw new Error("Could not confirm the cooperative collection authority.");

  let onChainAsset = await readAsset(umi, asset.publicKey);
  let mintSignature = saved.mintSignature;
  if (!onChainAsset) {
    if (saved.assetAddress)
      throw new Error("The previously recorded passport is missing on Devnet.");
    const attributeList = Object.entries({
      schema_version: "1",
      maker_id: item.makerId,
      cooperative_id: cooperative.id,
      craft: item.craft.en,
      story_sha256: digest,
    }).map(([key, value]) => ({ key, value }));
    try {
      mintSignature = await confirmed(
        umi,
        create(umi, {
          asset,
          collection: onChainCollection,
          owner: umi.identity.publicKey,
          authority: umi.identity,
          name: item.title.en,
          uri: mintUri,
          plugins: [{ type: "Attributes", attributeList }],
        }),
      );
    } catch (error) {
      if (!(await readAsset(umi, asset.publicKey))) throw error;
    }
  }
  onProgress?.("confirming");
  onChainAsset = await readAsset(umi, asset.publicKey);
  if (
    !onChainAsset ||
    onChainAsset.updateAuthority.type !== "Collection" ||
    onChainAsset.updateAuthority.address !== collection.publicKey ||
    onChainAsset.uri !== mintUri ||
    !onChainAsset.attributes?.attributeList.some(
      (entry) => entry.key === "story_sha256" && entry.value === digest,
    )
  )
    throw new Error(
      "The confirmed passport does not match the signed registration.",
    );
  if (!mintSignature)
    mintSignature = await findMintSignature(umi, asset.publicKey);
  if (
    saved.assetAddress !== assetAddress ||
    saved.mintSignature !== mintSignature
  ) {
    await store.put("items", item.id, {
      ...saved,
      assetAddress,
      collectionAddress,
      ...(mintSignature ? { mintSignature } : {}),
    });
  }
  return {
    assetAddress,
    collectionAddress,
    mintSignature,
    collectionSignature,
    assetExplorer: explorerAddress(assetAddress),
    collectionExplorer: explorerAddress(collectionAddress),
    transactionExplorer: mintSignature ? explorerTx(mintSignature) : undefined,
  };
}
