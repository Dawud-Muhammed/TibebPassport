import { randomBytes, randomUUID } from "node:crypto";
import {
  chmod,
  link,
  mkdir,
  readFile,
  rename,
  rm,
  writeFile,
} from "node:fs/promises";
import { parseEnv } from "node:util";
import { join } from "node:path";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { decodeSecret, walletEnv } from "../src/lib/solana/keys";
import type { WalletRole } from "../src/lib/solana/keys";

async function readExisting(path: string) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT")
      return null;
    throw error;
  }
}

async function keyFile(role: string, configured: string | undefined) {
  const path = join(".keys", `${role}.keypair.json`);
  let raw = await readExisting(path);
  if (raw === null) {
    const key = configured
      ? decodeSecret(configured)
      : nacl.sign.keyPair().secretKey;
    const temporary = join(".keys", `${randomUUID()}.tmp`);
    try {
      await writeFile(temporary, JSON.stringify(Array.from(key)), {
        mode: 0o600,
        flag: "wx",
      });
      try {
        await link(temporary, path);
      } catch (error) {
        if (!(
          error instanceof Error &&
          "code" in error &&
          error.code === "EEXIST"
        ))
          throw error;
      }
    } finally {
      await rm(temporary, { force: true });
    }
    raw = await readFile(path, "utf8");
  }
  const saved = decodeSecret(raw);
  if (
    configured &&
    bs58.encode(saved) !== bs58.encode(decodeSecret(configured))
  ) {
    throw new Error(
      `The configured ${role} wallet differs from its saved key file. Existing credentials were preserved.`,
    );
  }
  await chmod(path, 0o600);
  return saved;
}

async function main() {
  const path = ".env.local";
  let text =
    (await readExisting(path)) ?? (await readFile(".env.example", "utf8"));
  const env = parseEnv(text);
  const entries = new Map<string, string>();
  await mkdir(".keys", { recursive: true, mode: 0o700 });
  for (const role of Object.keys(walletEnv) as WalletRole[]) {
    const name = walletEnv[role];
    const key = await keyFile(role, env[name] || process.env[name]);
    entries.set(name, bs58.encode(key));
    console.log(`${role}: ${bs58.encode(key.slice(32))}`);
  }
  const configuredTreasury =
    env.TIBEB_TREASURY_PUBKEY || process.env.TIBEB_TREASURY_PUBKEY;
  let treasury = configuredTreasury;
  if (
    !treasury ||
    (await readExisting(".keys/treasury.keypair.json")) !== null
  ) {
    const saved = bs58.encode((await keyFile("treasury", undefined)).slice(32));
    if (treasury && treasury !== saved)
      throw new Error(
        "The treasury file and configured receiving address differ.",
      );
    treasury = saved;
  }
  entries.set("TIBEB_TREASURY_PUBKEY", treasury);
  console.log(`treasury: ${treasury}`);
  if (!env.SESSION_SECRET && !process.env.SESSION_SECRET)
    entries.set("SESSION_SECRET", randomBytes(32).toString("hex"));
  for (const [name, value] of entries) {
    const assignment = new RegExp(`^(?:export\\s+)?${name}\\s*=.*$`, "gm");
    if (assignment.test(text))
      text = text.replace(assignment, () => `${name}=${value}`);
    else text += `\n${name}=${value}\n`;
  }
  const temporary = join(".keys", `env-${randomUUID()}.tmp`);
  try {
    await writeFile(temporary, text, { mode: 0o600, flag: "wx" });
    await rename(temporary, path);
  } finally {
    await rm(temporary, { force: true });
  }
  console.log("Demo wallet configuration saved to .env.local and .keys/.");
}
void main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
