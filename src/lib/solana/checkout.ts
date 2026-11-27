import "server-only";
import { setTimeout as delay } from "node:timers/promises";
import type { Transaction, Umi } from "@metaplex-foundation/umi";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { z } from "zod";
import {
  addressSchema,
  idSchema,
  signatureSchema,
  saleReceiptSchema,
} from "@/lib/domain/schemas";
import { priceBreakdown } from "@/lib/domain/pricing";
import { getServerEnv } from "@/lib/env";
import { getStore } from "@/lib/store";
import { ApiError } from "@/lib/security/api";
import { buildPurchaseTx, prepareDemoPurchase } from "./purchase";
import { saleBuilder } from "./sale-transaction";
import type { SaleTerms } from "./sale-transaction";
import { readPassportOnChain } from "./passport";
import { getUmi } from "./umi";
import { verifyPassport, invalidateVerification } from "./verify";

export const prepareSchema = z.discriminatedUnion("mode", [
  z.strictObject({
    itemId: idSchema,
    mode: z.literal("wallet"),
    buyer: addressSchema,
  }),
  z.strictObject({ itemId: idSchema, mode: z.literal("demo") }),
]);
export const confirmSchema = z.strictObject({
  itemId: idSchema,
  buyer: addressSchema,
  signature: signatureSchema,
  transaction: z.base64().max(1644).optional(),
});

const unavailable = () =>
  new ApiError(
    503,
    "RPC_UNAVAILABLE",
    "Solana is unavailable. Try again in a moment.",
  );
const mismatch = () =>
  new ApiError(
    409,
    "PAYMENT_MISMATCH",
    "The transaction does not match this passport purchase.",
  );

async function listing(itemId: string) {
  const store = getStore();
  const item = await store.get("items", itemId);
  if (!item?.assetAddress || !item.collectionAddress)
    throw new ApiError(
      404,
      "ITEM_NOT_FOUND",
      "The recorded item could not be found.",
    );
  const coop = await store.get("cooperatives", item.cooperativeId);
  if (coop?.status !== "verified")
    throw new ApiError(
      409,
      "UNVERIFIED",
      "The issuing cooperative is unverified.",
    );
  return {
    item,
    coop,
    assetAddress: item.assetAddress,
    collectionAddress: item.collectionAddress,
  };
}

function purchaseError(error: unknown): never {
  if (error instanceof ApiError) throw error;
  const message = error instanceof Error ? error.message : "";
  if (message === "ALREADY_SOLD")
    throw new ApiError(
      409,
      "ALREADY_SOLD",
      "This passport has already changed hands.",
    );
  if (message === "WALLETS_MUST_DIFFER")
    throw new ApiError(400, "INVALID_BUYER", "Choose a separate buyer wallet.");
  if (message === "ITEM_NOT_LISTED")
    throw new ApiError(409, message, "This item is no longer listed.");
  if (message === "PASSPORT_ISSUER_MISMATCH")
    throw new ApiError(
      409,
      "UNVERIFIED",
      "The issuing cooperative could not be verified.",
    );
  if (/insufficient|debit an account|insufficientfunds/i.test(message))
    throw new ApiError(
      402,
      "INSUFFICIENT_FUNDS",
      "Fund the buyer wallet with Devnet test SOL and try again.",
    );
  if (/blockhash not found|block height exceeded|expired/i.test(message))
    throw new ApiError(
      409,
      "EXPIRED",
      "The purchase request expired. Prepare it again.",
    );
  if (/wallet key|configure|require SOLANA_CLUSTER/i.test(message))
    throw new ApiError(
      503,
      "WALLET_UNAVAILABLE",
      "The demo wallet is unavailable.",
    );
  throw unavailable();
}

export async function preparePurchase(input: z.infer<typeof prepareSchema>) {
  const { item, coop, assetAddress } = await listing(input.itemId);
  if (!item.listed)
    throw new ApiError(
      409,
      "ITEM_NOT_LISTED",
      "This item is no longer listed.",
    );
  const report = await verifyPassport(assetAddress);
  if (report.verdict === "unavailable") throw unavailable();
  if (
    report.verdict !== "verified" ||
    report.proof.issuerWallet !== coop.wallet
  ) {
    throw new ApiError(
      409,
      "UNVERIFIED",
      "This passport did not pass all verification checks.",
    );
  }
  try {
    const prepared =
      input.mode === "demo"
        ? await prepareDemoPurchase(item)
        : await buildPurchaseTx(item, input.buyer);
    return { ...prepared, mode: input.mode };
  } catch (error) {
    purchaseError(error);
  }
}

export function matchesSignedSale(
  umi: Umi,
  tx: Transaction,
  expected: SaleTerms,
  signature: string,
) {
  // Recreate all four instructions, account privileges, recipients and amounts at the signed blockhash.
  const message = saleBuilder(umi, expected)
    .setBlockhash(tx.message.blockhash)
    .build(umi).serializedMessage;
  if (
    !Buffer.from(message).equals(tx.serializedMessage) ||
    tx.signatures.length !== 2 ||
    bs58.encode(tx.signatures[0]!) !== signature
  )
    return false;
  return tx.signatures.every(
    (sig, index) =>
      sig.length === 64 &&
      nacl.sign.detached.verify(
        message,
        sig,
        bs58.decode(tx.message.accounts[index]!),
      ),
  );
}

export async function confirmPurchase(input: z.infer<typeof confirmSchema>) {
  const store = getStore();
  const existing = await store.get("receipts", input.signature);
  if (existing) {
    if (existing.buyer !== input.buyer || existing.itemId !== input.itemId)
      throw mismatch();
    return { receipt: existing, stored: true };
  }
  const { item, coop, assetAddress, collectionAddress } = await listing(
    input.itemId,
  );
  const env = getServerEnv();
  if (!env.TIBEB_TREASURY_PUBKEY)
    throw new ApiError(
      503,
      "WALLET_UNAVAILABLE",
      "The receiving wallet is unavailable.",
    );
  const terms = {
    buyer: input.buyer,
    cooperativeWallet: coop.wallet,
    treasuryWallet: env.TIBEB_TREASURY_PUBKEY,
    assetAddress,
    collectionAddress,
    ...priceBreakdown(
      item.priceEtb,
      env.DEMO_ETB_PER_SOL,
      env.TIBEB_COMMISSION_BPS,
    ),
  };
  const umi = await getUmi().catch(purchaseError);
  const signature = bs58.decode(input.signature);
  const lookup = () =>
    umi.rpc
      .getTransaction(signature, { commitment: "confirmed" })
      .catch(purchaseError);
  let confirmed = await lookup();
  if (!confirmed && input.transaction) {
    let tx: Transaction;
    try {
      tx = umi.transactions.deserialize(
        Buffer.from(input.transaction, "base64"),
      );
    } catch {
      throw mismatch();
    }
    if (!matchesSignedSale(umi, tx, terms, input.signature)) throw mismatch();
    const owner = (await readPassportOnChain(assetAddress).catch(purchaseError))
      ?.owner;
    if (owner !== input.buyer && owner !== coop.wallet)
      throw new ApiError(
        409,
        "ALREADY_SOLD",
        "Another buyer holds this passport.",
      );
    if (owner === coop.wallet) {
      try {
        await umi.rpc.sendTransaction(tx, {
          skipPreflight: false,
          preflightCommitment: "confirmed",
          maxRetries: 3,
        });
      } catch (error) {
        // A competing sale can land between the ownership check and preflight.
        const latest =
          await readPassportOnChain(assetAddress).catch(purchaseError);
        if (
          latest &&
          latest.owner !== coop.wallet &&
          latest.owner !== input.buyer
        ) {
          throw new ApiError(
            409,
            "ALREADY_SOLD",
            "Another buyer holds this passport.",
          );
        }
        if (latest?.owner !== input.buyer) purchaseError(error);
      }
    }
    for (let attempt = 0; attempt < 5 && !confirmed; attempt++) {
      await delay(500);
      confirmed = await lookup();
    }
  }
  if (!confirmed)
    throw new ApiError(
      409,
      "CONFIRMATION_PENDING",
      "Solana has not confirmed this payment. Retry the same signature.",
    );
  if (
    confirmed.meta.err ||
    !matchesSignedSale(umi, confirmed, terms, input.signature)
  )
    throw mismatch();
  const chain = await readPassportOnChain(assetAddress).catch(purchaseError);
  if (chain?.owner !== input.buyer)
    throw new ApiError(
      409,
      "OWNER_MISMATCH",
      "The buyer is not the current holder.",
    );
  const soldAt =
    confirmed.response.blockTime !== undefined
      ? new Date(Number(confirmed.response.blockTime) * 1000).toISOString()
      : new Date().toISOString();
  const receipt = saleReceiptSchema.parse({
    signature: input.signature,
    itemId: item.id,
    assetAddress,
    buyer: input.buyer,
    cooperativeWallet: coop.wallet,
    treasuryWallet: terms.treasuryWallet,
    priceEtb: item.priceEtb,
    priceLamports: terms.priceLamports,
    commissionLamports: terms.commissionLamports,
    soldAt,
  });
  invalidateVerification(assetAddress);
  try {
    if (await store.create("receipts", input.signature, receipt))
      return { receipt, stored: true };
    const saved = await store.get("receipts", input.signature);
    if (saved) return { receipt: saved, stored: true };
  } catch {
    // The chain transaction remains the receipt when the production store is read-only.
  }
  return { receipt, stored: false };
}
