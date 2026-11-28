import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { transferV1 } from "@metaplex-foundation/mpl-core";
import { publicKey, createSignerFromKeypair } from "@metaplex-foundation/umi";
import { getMarketplaceIssuer } from "@/lib/solana/marketplace-issuer";
import { readPassportOnChain } from "@/lib/solana/passport";
import { addressSchema, idSchema, signatureSchema } from "@/lib/domain/schemas";
import { ApiError } from "@/lib/security/api";
import { changeCommerce } from "./inventory";
import { claimMessage } from "./claim-message";
import type { Order, Actor } from "./model";

function buyerKey(buyerId: string) {
  const secret = z
    .string()
    .regex(/^[\da-f]{64}$/i)
    .parse(process.env.PASSPORT_CUSTODY_SECRET);
  const seed = createHmac("sha256", Buffer.from(secret, "hex"))
    .update("tibeb:buyer:devnet:v1|" + buyerId)
    .digest();
  return nacl.sign.keyPair.fromSeed(seed);
}
export async function transferPassports(order: Order) {
  if (
    order.status !== "delivered" ||
    order.payment !== "paid" ||
    order.paymentReview ||
    (order.dispute && !order.dispute.resolution)
  )
    throw new Error("Delivery is not confirmed.");
  const { umi } = await getMarketplaceIssuer(order.coopId);
  const key = buyerKey(order.buyerId);
  const buyer = createSignerFromKeypair(
    umi,
    umi.eddsa.createKeypairFromSecretKey(key.secretKey),
  );
  for (const line of order.lines) {
    const claim = order.claims[line.unitId];
    if (claim?.confirmed || (!claim && order.transfers[line.unitId])) continue;
    const dest = claim ? publicKey(claim.address) : buyer.publicKey;
    const authority = claim ? buyer : umi.identity;
    const chain = await readPassportOnChain(line.assetAddress);
    if (
      !chain?.collectionAddress ||
      chain.updateAuthority !== umi.identity.publicKey ||
      chain.attributes.cooperative_id !== order.coopId
    )
      throw new Error("The passport issuer could not be confirmed.");
    if (chain.owner !== dest) {
      if (chain.owner !== authority.publicKey)
        throw new Error("The current passport owner could not be confirmed.");
      const receipt = await transferV1(umi, {
        asset: publicKey(line.assetAddress),
        collection: publicKey(chain.collectionAddress),
        authority,
        newOwner: dest,
        payer: umi.payer,
      }).sendAndConfirm(umi, { confirm: { commitment: "confirmed" } });
      if (receipt.result.value.err !== null)
        throw new Error("The passport transfer was not confirmed.");
      if ((await readPassportOnChain(line.assetAddress))?.owner !== dest)
        throw new Error("New ownership has not yet been confirmed.");
    }
    // A process may have stopped after confirmation. Recover by checking the actual owner.
    await changeCommerce((s) => {
      const current = s.orders.find((o) => o.id === order.id)!;
      if (claim) {
        const recorded = current.claims[line.unitId];
        if (recorded?.address === dest) recorded.confirmed = true;
      } else current.transfers[line.unitId] = String(dest);
    });
  }
}
export const claimSchema = z.strictObject({
  orderId: z.uuid(),
  unitId: idSchema,
  address: addressSchema,
  signature: signatureSchema,
});
export async function claimPassport(
  user: Actor,
  input: z.infer<typeof claimSchema>,
) {
  const { orderId, unitId, address, signature } = input;
  const message = claimMessage(orderId, unitId, address);
  if (
    !nacl.sign.detached.verify(
      new TextEncoder().encode(message),
      bs58.decode(signature),
      bs58.decode(address),
    )
  )
    throw new ApiError(
      403,
      "SIGNATURE_INVALID",
      "Your wallet could not confirm this claim.",
    );
  const order = await changeCommerce((s) => {
    const o = s.orders.find((x) => x.id === orderId && x.buyerId === user.id);
    if (
      !o ||
      o.status !== "delivered" ||
      !o.transfers[unitId] ||
      !o.lines.some((line) => line.unitId === unitId) ||
      o.refundPending ||
      o.paymentReview ||
      (o.dispute && !o.dispute.resolution)
    )
      throw new ApiError(
        409,
        "CLAIM_UNAVAILABLE",
        "This passport is unavailable for transfer.",
      );
    if (
      address === o.transfers[unitId] ||
      (o.claims[unitId] && o.claims[unitId].address !== address)
    )
      throw new ApiError(
        409,
        "CLAIM_UNAVAILABLE",
        "Another destination is already recorded.",
      );
    o.claims[unitId] ??= { address, confirmed: false };
    return o;
  });
  await transferPassports(order);
}
