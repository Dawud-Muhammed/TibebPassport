import { transferV1 } from "@metaplex-foundation/mpl-core";
import { transferSol } from "@metaplex-foundation/mpl-toolbox";
import {
  createNoopSigner,
  lamports,
  publicKey,
  transactionBuilder,
} from "@metaplex-foundation/umi";
import type { Umi } from "@metaplex-foundation/umi";

export function saleMemo(asset: string, total: number, commission: number) {
  return `tibeb:sale:v1|${asset}|${total}|${commission}`;
}

export type SaleTerms = {
  buyer: string;
  cooperativeWallet: string;
  treasuryWallet: string;
  assetAddress: string;
  collectionAddress: string;
  priceLamports: number;
  cooperativeLamports: number;
  commissionLamports: number;
};

export function saleBuilder(umi: Umi, terms: SaleTerms) {
  const buyer = createNoopSigner(publicKey(terms.buyer));
  const cooperative = createNoopSigner(publicKey(terms.cooperativeWallet));
  const treasury = publicKey(terms.treasuryWallet);
  return transactionBuilder()
    .useLegacyVersion()
    .setFeePayer(buyer)
    .add(
      transferSol(umi, {
        source: buyer,
        destination: cooperative.publicKey,
        amount: lamports(terms.cooperativeLamports),
      }),
    )
    .add(
      transferSol(umi, {
        source: buyer,
        destination: treasury,
        amount: lamports(terms.commissionLamports),
      }),
    )
    .add(
      transferV1(umi, {
        asset: publicKey(terms.assetAddress),
        collection: publicKey(terms.collectionAddress),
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
            terms.assetAddress,
            terms.priceLamports,
            terms.commissionLamports,
          ),
        ),
      },
      signers: [],
      bytesCreatedOnChain: 0,
    });
}
