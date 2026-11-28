import "server-only";
import type {
  RpcGetTransactionResponseOther,
  TransactionWithMeta,
  Umi,
} from "@metaplex-foundation/umi";
import bs58 from "bs58";
import { addressSchema, signatureSchema } from "@/lib/domain/schemas";
import type { SaleReceipt } from "@/lib/domain/types";
import { getServerEnv } from "@/lib/env";
import { getStore } from "@/lib/store";
import { matchesSignedSale } from "./checkout";
import { getUmi } from "./umi";

type ReceiptView = Omit<SaleReceipt, "soldAt" | "priceEtb"> & {
  soldAt: string | null;
  priceEtb: number | null;
};

function readSaleMemo(tx: TransactionWithMeta) {
  const last = tx.message.instructions.at(-1);
  if (tx.meta.err || !last) return null;
  const [version, assetAddress, total, fee, ...extra] = new TextDecoder()
    .decode(last.data)
    .split("|");
  if (
    version !== "tibeb:sale:v1" ||
    !assetAddress ||
    !addressSchema.safeParse(assetAddress).success ||
    !total ||
    !fee ||
    extra.length
  )
    return null;
  const priceLamports = Number(total);
  const commissionLamports = Number(fee);
  if (
    !Number.isSafeInteger(priceLamports) ||
    !Number.isSafeInteger(commissionLamports) ||
    priceLamports <= 0 ||
    commissionLamports < 0 ||
    commissionLamports > priceLamports
  )
    return null;
  return { assetAddress, priceLamports, commissionLamports };
}

export function readHistoricalSale(
  umi: Umi,
  tx: TransactionWithMeta & RpcGetTransactionResponseOther,
  signature: string,
  issuer: {
    assetAddress: string;
    collectionAddress: string;
    cooperativeWallet: string;
    treasuryWallet: string;
  },
) {
  const memo = readSaleMemo(tx);
  const buyer = tx.message.accounts[0];
  if (!memo || memo.assetAddress !== issuer.assetAddress || !buyer) return null;
  const terms = {
    ...issuer,
    ...memo,
    cooperativeLamports: memo.priceLamports - memo.commissionLamports,
    buyer,
  };
  if (!matchesSignedSale(umi, tx, terms, signature)) return null;
  const time = tx.response.blockTime;
  return {
    ...terms,
    signature,
    soldAt: time == null ? null : new Date(Number(time) * 1000).toISOString(),
  };
}

export async function findReceipt(
  signature: string,
): Promise<ReceiptView | null> {
  if (!signatureSchema.safeParse(signature).success) return null;
  const store = getStore();
  const stored = await store.get("receipts", signature);
  if (stored) return stored;
  const umi = await getUmi();
  const tx = await umi.rpc.getTransaction(bs58.decode(signature), {
    commitment: "confirmed",
  });
  const memo = tx && readSaleMemo(tx);
  if (!tx || !memo) return null;
  const item = (await store.list("items")).find(
    (row) => row.assetAddress === memo.assetAddress,
  );
  if (!item?.collectionAddress) return null;
  const cooperative = await store.get("cooperatives", item.cooperativeId);
  if (!cooperative) return null;
  const treasuryWallet = getServerEnv().TIBEB_TREASURY_PUBKEY;
  if (!treasuryWallet) throw new Error("The receiving wallet is unavailable.");
  const sale = readHistoricalSale(umi, tx, signature, {
    assetAddress: memo.assetAddress,
    collectionAddress: item.collectionAddress,
    cooperativeWallet: cooperative.wallet,
    treasuryWallet,
  });
  // V1 signs the SOL split. Historical ETB prices are only recorded in saved receipts.
  return sale && { ...sale, itemId: item.id, priceEtb: null };
}
