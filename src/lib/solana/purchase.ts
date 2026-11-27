import "server-only";
import { createNoopSigner, publicKey } from "@metaplex-foundation/umi";
import { saleBuilder } from "./sale-transaction";
export { saleMemo } from "./sale-transaction";
import bs58 from "bs58";
import { getServerEnv } from "@/lib/env";
import { priceBreakdown } from "@/lib/domain/pricing";
import type { CraftItem } from "@/lib/domain/types";
import { readPassportOnChain } from "./passport";
import { getUmi } from "./umi";

export async function buildPurchaseTx(item: CraftItem, buyerAddress: string) {
  if (!item.listed || !item.assetAddress || !item.collectionAddress)
    throw new Error("ITEM_NOT_LISTED");
  const umi = await getUmi("coop");
  const env = getServerEnv();
  if (!env.TIBEB_TREASURY_PUBKEY) throw new Error("TREASURY_NOT_CONFIGURED");
  const buyer = createNoopSigner(publicKey(buyerAddress));
  const cooperative = umi.identity;
  const treasury = publicKey(env.TIBEB_TREASURY_PUBKEY);
  if (new Set([buyer.publicKey, cooperative.publicKey, treasury]).size !== 3)
    throw new Error("WALLETS_MUST_DIFFER");
  const chain = await readPassportOnChain(item.assetAddress);
  if (
    !chain ||
    chain.collectionAddress !== item.collectionAddress ||
    chain.updateAuthority !== cooperative.publicKey
  ) {
    throw new Error("PASSPORT_ISSUER_MISMATCH");
  }
  if (chain.owner !== cooperative.publicKey) throw new Error("ALREADY_SOLD");
  const price = priceBreakdown(
    item.priceEtb,
    env.DEMO_ETB_PER_SOL,
    env.TIBEB_COMMISSION_BPS,
  );
  const validity = await umi.rpc.getLatestBlockhash({
    commitment: "confirmed",
  });
  const terms = {
    buyer: buyer.publicKey.toString(),
    cooperativeWallet: cooperative.publicKey.toString(),
    treasuryWallet: treasury.toString(),
    assetAddress: item.assetAddress,
    collectionAddress: item.collectionAddress,
    ...price,
  };
  const builder = saleBuilder(umi, terms).setBlockhash(validity);
  const transaction = await cooperative.signTransaction(builder.build(umi));
  return {
    transaction: Buffer.from(umi.transactions.serialize(transaction)).toString(
      "base64",
    ),
    ...validity,
    ...terms,
  };
}

export type PreparedPurchase = Awaited<ReturnType<typeof buildPurchaseTx>>;

/** Only sign a server-built sale of the supplied stored listing. */
export async function prepareDemoPurchase(item: CraftItem) {
  const umi = await getUmi("buyer");
  const prepared = await buildPurchaseTx(item, umi.identity.publicKey);
  const transaction = umi.transactions.deserialize(
    Buffer.from(prepared.transaction, "base64"),
  );
  const signed = await umi.identity.signTransaction(transaction);
  return {
    ...prepared,
    transaction: Buffer.from(umi.transactions.serialize(signed)).toString(
      "base64",
    ),
    signature: bs58.encode(signed.signatures[0]!),
  };
}

export async function purchaseAsDemoBuyer(item: CraftItem) {
  const prepared = await prepareDemoPurchase(item);
  const umi = await getUmi("buyer");
  const signed = umi.transactions.deserialize(
    Buffer.from(prepared.transaction, "base64"),
  );
  const signature = await umi.rpc.sendTransaction(signed, {
    skipPreflight: false,
    preflightCommitment: "confirmed",
    maxRetries: 3,
  });
  const result = await umi.rpc.confirmTransaction(signature, {
    commitment: "confirmed",
    strategy: {
      type: "blockhash",
      blockhash: prepared.blockhash,
      lastValidBlockHeight: prepared.lastValidBlockHeight,
    },
  });
  if (result.value.err) throw new Error("PURCHASE_FAILED");
  return { ...prepared, signature: bs58.encode(signature) };
}
