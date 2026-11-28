import { api } from "@/lib/security/api";
import { z } from "zod";
import { getStoreDriver } from "@/lib/store";
import { getServerEnv } from "@/lib/env";
import packageInfo from "../../../../package.json";

const reply = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.literal(1),
  result: z.literal("ok"),
});

export async function GET(request: Request) {
  return api(request, async () => {
    const env = getServerEnv();
    let rpcResponds = false;
    if (env.SOLANA_CLUSTER === "devnet") {
      try {
        const response = await fetch(env.SOLANA_RPC_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getHealth" }),
          signal: AbortSignal.timeout(3000),
          cache: "no-store",
        });
        rpcResponds =
          response.ok && reply.safeParse(await response.json()).success;
      } catch {
        // The local application and its store can remain available during an RPC outage.
      }
    }
    return Response.json(
      {
        version: packageInfo.version,
        cluster: env.SOLANA_CLUSTER ?? "unconfigured",
        storeDriver: getStoreDriver(),
        rpcResponds,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  });
}
