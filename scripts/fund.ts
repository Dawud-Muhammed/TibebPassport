import { readFile, writeFile } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { publicKey } from "@metaplex-foundation/umi";
import type { Umi } from "@metaplex-foundation/umi";
import { readServerEnv } from "../src/lib/env-schema";
import { signatureSchema } from "../src/lib/domain/schemas";
import { explorerTx } from "../src/lib/solana/explorer";
import { walletAddress } from "../src/lib/solana/keys";
import { getUmi } from "../src/lib/solana/umi";

const coin = 1_000_000_000;
const marker = "<!-- tibeb-devnet-funding -->";
async function requestAirdrop(umi: Umi, address: string, amount: number) {
  const response = await fetch(umi.rpc.getEndpoint(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(8000),
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "requestAirdrop",
      params: [address, amount],
    }),
  });
  if (response.status === 410) throw new Error("RPC_AIRDROP_RETIRED");
  if (response.status === 429) throw new Error("RPC_QUOTA");
  if (!response.ok) throw new Error("FAUCET_UNAVAILABLE");
  const data = z
    .object({
      result: signatureSchema.optional(),
      error: z.object({ code: z.number(), message: z.string() }).optional(),
    })
    .parse(await response.json());
  if (
    data.error?.code === 410 ||
    /no longer|deprecated|disabled/i.test(data.error?.message ?? "")
  )
    throw new Error("RPC_AIRDROP_RETIRED");
  if (
    data.error?.code === 429 ||
    /limit|quota|too many/i.test(data.error?.message ?? "")
  )
    throw new Error("RPC_QUOTA");
  if (!data.result) throw new Error("FAUCET_UNAVAILABLE");
  return data.result;
}

async function fund(umi: Umi, address: string, target: number) {
  const key = publicKey(address);
  const balance = async () =>
    Number(
      (await umi.rpc.getBalance(key, { commitment: "confirmed" })).basisPoints,
    );
  let lastFailure = "The faucet declined the request.";
  for (let attempt = 0; attempt < 3; attempt++) {
    const before = await balance();
    if (before >= target)
      return { ok: true, detail: `${before / coin} test SOL confirmed.` };
    try {
      const sig = await requestAirdrop(umi, address, target - before);
      // Poll the balance over HTTPS, including on servers without WebSockets.
      for (let poll = 0; poll < 8; poll++) {
        await delay(1250);
        const amount = await balance();
        if (amount >= target)
          return {
            ok: true,
            detail: `${amount / coin} test SOL confirmed. ${explorerTx(sig)}`,
          };
      }
      return {
        ok: false,
        detail:
          "The faucet returned a signature; its balance has not confirmed yet.",
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message === "RPC_AIRDROP_RETIRED")
        return { ok: false, detail: "The RPC provider has retired airdrops." };
      if (message === "RPC_QUOTA")
        return { ok: false, detail: "The faucet rate-limited this request." };
      lastFailure = "The Devnet faucet did not confirm the request.";
      if (attempt < 2) await delay(1200 * 2 ** attempt);
    }
  }
  return { ok: false, detail: lastFailure };
}

async function main() {
  const env = readServerEnv(process.env);
  const wallets = [
    { role: "Cooperative", address: walletAddress("coop"), target: 0.1 * coin },
    {
      role: "Demo buyer",
      address: walletAddress("buyer"),
      target: 0.25 * coin,
    },
    { role: "Forger", address: walletAddress("forger"), target: 0.1 * coin },
    {
      role: "Treasury",
      address: env.TIBEB_TREASURY_PUBKEY,
      target: 0.01 * coin,
    },
  ];
  const missing: string[] = [];
  const umi = await getUmi();
  for (const wallet of wallets) {
    if (!wallet.address)
      throw new Error("Run pnpm keys to configure the treasury.");
    const result = await fund(umi, wallet.address, wallet.target);
    console.log(`${wallet.role} ${wallet.address}: ${result.detail}`);
    if (!result.ok)
      missing.push(
        `- ${wallet.role} · \`${wallet.address}\` · at least ${wallet.target / coin} test SOL. ${result.detail}`,
      );
  }
  const path = "docs/BLOCKERS.md";
  const previous = await readFile(path, "utf8");
  const [before, section] = previous.split(marker);
  const after = section?.split("<!-- /tibeb-devnet-funding -->")[1] ?? "";
  const instructions = missing.length
    ? [
        marker,
        "### Devnet funding",
        "",
        "Open [Solana's faucet](https://faucet.solana.com/), choose Devnet, paste each address below, select an available amount and confirm. If prompted, sign in to the faucet. Once the transfers confirm, run `pnpm fund`, `pnpm seed` and `pnpm demo:flow`.",
        "",
        ...missing,
        "<!-- /tibeb-devnet-funding -->",
        "",
      ].join("\n")
    : "";
  const updated =
    `${(before ?? "").trimEnd()}\n\n${instructions}${after.trimStart()}`.trimEnd() +
    "\n";
  if (previous !== updated) await writeFile(path, updated);
}
void main().catch(() => {
  console.error(
    "Funding could not reach a confirmed Devnet endpoint or read the configured wallets. Run pnpm keys, check SOLANA_CLUSTER and SOLANA_RPC_URL, then retry pnpm fund.",
  );
  process.exitCode = 1;
});
