import { spawnSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { parseArgs, parseEnv } from "node:util";
import { z } from "zod";
import { readServerEnv } from "../src/lib/env-schema";

async function main() {
  const { values } = parseArgs({
    options: {
      url: { type: "string" },
      target: { type: "string" },
      "check-only": { type: "boolean" },
    },
  });
  const target = z.enum(["preview", "production"]).parse(values.target);
  const site = z.url({ protocol: /^https$/ }).parse(values.url);
  const local = parseEnv(await readFile(".env.local", "utf8"));
  const config = readServerEnv({ ...local, NEXT_PUBLIC_APP_URL: site });
  if (config.SOLANA_CLUSTER !== "devnet")
    throw new Error("Select Devnet in .env.local.");
  if (["localhost", "127.0.0.1", "[::1]"].includes(new URL(site).hostname)) {
    throw new Error(
      "Use the confirmed HTTPS domain from the linked Vercel project.",
    );
  }
  // An integration may have populated the two Upstash variables directly in Vercel.
  const deploymentKeys = [
    "SOLANA_CLUSTER",
    "SOLANA_RPC_URL",
    "NEXT_PUBLIC_APP_URL",
    "COOP_SECRET_KEY",
    "DEMO_BUYER_SECRET_KEY",
    "FORGER_SECRET_KEY",
    "TIBEB_TREASURY_PUBKEY",
    "TIBEB_COMMISSION_BPS",
    "DEMO_ETB_PER_SOL",
    "COOP_ACCESS_CODE",
    "SESSION_SECRET",
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
    "MINT_LIMIT_PER_HOUR",
    "MINT_LIMIT_PER_DAY",
  ] as const;
  const entries = deploymentKeys.flatMap((name) => {
    const value = config[name];
    return value === undefined || value === ""
      ? []
      : [[name, String(value)] as const];
  });
  if (values["check-only"]) {
    console.log(
      "Validated " +
        entries.length +
        " environment settings for " +
        target +
        ". No values were sent.",
    );
  } else {
    const project = z
      .object({ projectId: z.string().min(1), orgId: z.string().min(1) })
      .parse(
        JSON.parse(await readFile(".vercel/project.json", "utf8")) as unknown,
      );
    const manager = process.env.npm_execpath;
    if (!manager) throw new Error("Run this command through pnpm deploy:env.");
    for (const [name, value] of entries) {
      // Neither the shell nor the process list receives the value.
      const result = spawnSync(
        process.execPath,
        [
          manager,
          "dlx",
          "vercel@68.0.0",
          "env",
          "add",
          name,
          "--environment",
          target,
          "--force",
          "--yes",
          "--type",
          /SECRET|TOKEN|ACCESS_CODE|RPC_URL/.test(name) ? "secret" : "config",
        ],
        {
          input: String(value),
          env: {
            ...process.env,
            VERCEL_PROJECT_ID: project.projectId,
            VERCEL_ORG_ID: project.orgId,
          },
          stdio: ["pipe", "pipe", "pipe"],
          timeout: 120_000,
        },
      );
      if (result.error || result.status !== 0)
        throw new Error(
          "Vercel could not set " +
            name +
            ". Check login and the linked project before retrying.",
        );
      console.log("Set " + name + " for " + target);
    }
  }
}
void main().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Deployment settings could not be applied.",
  );
  process.exitCode = 1;
});
