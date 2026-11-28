import "server-only";
import { createHmac } from "node:crypto";
import { keypairIdentity, type Umi } from "@metaplex-foundation/umi";
import { z } from "zod";
import { loadSecret } from "./keys";
import { getUmi } from "./umi";
export function cooperativeKey(
  umi: Umi,
  id: string,
  purpose: "issuer" | "registry",
) {
  const seed = createHmac("sha256", loadSecret("coop"))
    .update(
      JSON.stringify([
        "tibeb:marketplace:" + purpose + ":v1",
        z.uuid().parse(id),
      ]),
    )
    .digest();
  return umi.eddsa.createKeypairFromSeed(seed);
}
export async function getMarketplaceIssuer(id: string) {
  const umi = await getUmi("coop"),
    keypair = cooperativeKey(umi, id, "issuer");
  umi.use(keypairIdentity(keypair, false));
  return { umi, secret: keypair.secretKey };
}
