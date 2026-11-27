import "server-only";
import { timingSafeEqual } from "node:crypto";
import bs58 from "bs58";
import nacl from "tweetnacl";
import { z } from "zod";

export const walletEnv = {
  coop: "COOP_SECRET_KEY",
  buyer: "DEMO_BUYER_SECRET_KEY",
  forger: "FORGER_SECRET_KEY",
} as const;
export type WalletRole = keyof typeof walletEnv;
const keyArray = z.array(z.int().min(0).max(255)).length(64);

export function decodeSecret(encoded: string): Uint8Array {
  try {
    const text = encoded.trim();
    const key = text.startsWith("[")
      ? Uint8Array.from(keyArray.parse(JSON.parse(text) as unknown))
      : bs58.decode(text);
    if (key.length !== 64) throw new Error();
    const full = nacl.sign.keyPair.fromSeed(key.slice(0, 32)).secretKey;
    if (!timingSafeEqual(key, full)) throw new Error();
    return key;
  } catch {
    throw new Error(
      "The configured wallet key is invalid. Check the private wallet configuration.",
    );
  }
}

export function loadSecret(
  role: WalletRole,
  source: Record<string, string | undefined> = process.env,
) {
  const encoded = source[walletEnv[role]];
  if (!encoded)
    throw new Error(
      `Configure ${walletEnv[role]} or run pnpm keys on the demo server.`,
    );
  return decodeSecret(encoded);
}

export function walletAddress(
  role: WalletRole,
  source: Record<string, string | undefined> = process.env,
) {
  return bs58.encode(loadSecret(role, source).slice(32));
}
