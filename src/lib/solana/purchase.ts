import "server-only";
import { transferV1 } from "@metaplex-foundation/mpl-core";
import { transferSol } from "@metaplex-foundation/mpl-toolbox";
import {
  createNoopSigner,
  lamports,
  publicKey,
  transactionBuilder,
} from "@metaplex-foundation/umi";
import bs58 from "bs58";
import { getServerEnv } from "@/lib/env";
import { priceBreakdown } from "@/lib/domain/pricing";
import type { CraftItem } from "@/lib/domain/types";
import { readPassportOnChain } from "./passport";
import { getUmi } from "./umi";

export function saleMemo(asset: string, total: number, commission: number) {
  return `tibeb:sale:v1|${asset}|${total}|${commission}`;
}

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
  const builder = transactionBuilder()
    .useLegacyVersion()
    .setFeePayer(buyer)
    .setBlockhash(validity)
    .add(
      transferSol(umi, {
        source: buyer,
        destination: cooperative.publicKey,
        amount: lamports(price.cooperativeLamports),
      }),
    )
    .add(
      transferSol(umi, {
        source: buyer,
        destination: treasury,
        amount: lamports(price.commissionLamports),
      }),
    )
    .add(
      transferV1(umi, {
        asset: publicKey(item.assetAddress),
        collection: publicKey(item.collectionAddress),
        payer: buyer,
        authority: cooperative,
        newOwner: buyer.publicKey,
        systemProgram: publicKey("11111111111111111111111111111111"),
      }),
    )
    .add({
      instruction: {
        programId: publicKey("MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr"),
        keys: [],
        data: new TextEncoder().encode(
          saleMemo(
            item.assetAddress,
            price.priceLamports,
            price.commissionLamports,
          ),
        ),
      },
      signers: [],
      bytesCreatedOnChain: 0,
    });
  const transaction = await cooperative.signTransaction(builder.build(umi));
  return {
    transaction: Buffer.from(umi.transactions.serialize(transaction)).toString(
      "base64",
    ),
    ...validity,
    buyer: buyer.publicKey.toString(),
    cooperativeWallet: cooperative.publicKey.toString(),
    treasuryWallet: treasury.toString(),
    assetAddress: item.assetAddress,
    ...price,
  };
}

export type PreparedPurchase = Awaited<ReturnType<typeof buildPurchaseTx>>;

/** Only sign a server-built sale of the supplied stored listing. */
export async function purchaseAsDemoBuyer(item: CraftItem) {
  const umi = await getUmi("buyer");
  const prepared = await buildPurchaseTx(item, umi.identity.publicKey);
  const transaction = umi.transactions.deserialize(
    Buffer.from(prepared.transaction, "base64"),
  );
  const signed = await umi.identity.signTransaction(transaction);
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
