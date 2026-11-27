import "server-only";
import { setTimeout as delay } from "node:timers/promises";
import { keypairIdentity } from "@metaplex-foundation/umi";
import { mplCore } from "@metaplex-foundation/mpl-core";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import { z } from "zod";
import { readServerEnv } from "../env-schema";
import { loadSecret } from "./keys";
import type { WalletRole } from "./keys";

export const devnetGenesis = "EtWTRABZaYq6iMfeYKouRu166VU2xqa1wcaWoxPkrZBG";

export function assertDevnet(cluster: string | undefined) {
  if (cluster !== "devnet")
    throw new Error("Wallet operations require SOLANA_CLUSTER=devnet.");
}

export function assertDevnetGenesis(hash: string) {
  if (hash !== devnetGenesis)
    throw new Error("This RPC endpoint is not Solana Devnet.");
}

// The SDK sends JSON-RPC as text. Mutations get a single transmission so an
// uncertain response never automatically causes a second airdrop or payment.
async function rpcFetch(input: RequestInfo | URL, init?: RequestInit) {
  const body: unknown =
    typeof init?.body === "string" ? JSON.parse(init.body) : undefined;
  const method = z.object({ method: z.string() }).safeParse(body);
  const tries = method.success && method.data.method.startsWith("get") ? 3 : 1;
  for (let attempt = 0; ; attempt++) {
    const timeout = AbortSignal.timeout(6000);
    const signal = init?.signal
      ? AbortSignal.any([init.signal, timeout])
      : timeout;
    try {
      const response = await fetch(input, {
        ...init,
        signal,
        redirect: "error",
        cache: "no-store",
      });
      if (
        response.ok ||
        (response.status !== 429 && response.status < 500) ||
        attempt + 1 >= tries
      )
        return response;
      await response.body?.cancel();
    } catch {
      if (attempt + 1 >= tries || init?.signal?.aborted)
        throw new Error("The Solana Devnet RPC is unavailable.");
    }
    await delay(250 * 2 ** attempt);
  }
}

export async function getUmi(role?: WalletRole) {
  assertDevnet(process.env.SOLANA_CLUSTER);
  const env = readServerEnv(process.env);
  const umi = createUmi(env.SOLANA_RPC_URL, {
    commitment: "confirmed",
    fetch: rpcFetch,
    disableRetryOnRateLimit: true,
    confirmTransactionInitialTimeout: 30_000,
  }).use(mplCore());
  assertDevnetGenesis(await umi.rpc.getGenesisHash());
  if (role)
    umi.use(
      keypairIdentity(umi.eddsa.createKeypairFromSecretKey(loadSecret(role))),
    );
  return umi;
}
