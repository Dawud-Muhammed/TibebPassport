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

async function devnetHealth(url: string) {
  const signal = AbortSignal.timeout(3000);
  const probe = () =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getHealth" }),
      signal,
      cache: "no-store",
    });
  let response: Response;
  try {
    response = await probe();
  } catch (error) {
    // Node fetch rejects transport failures before receiving an HTTP response.
    if (signal.aborted || !(error instanceof TypeError)) throw error;
    response = await probe();
  }
  return response.ok && reply.safeParse(await response.json()).success;
}

export async function GET(request: Request) {
  return api(request, async () => {
    const env = getServerEnv();
    let rpcResponds = false;
    if (env.SOLANA_CLUSTER === "devnet") {
      try {
        rpcResponds = await devnetHealth(env.SOLANA_RPC_URL);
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
