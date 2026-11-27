import nacl from "tweetnacl";
import bs58 from "bs58";
import { afterEach, expect, it, vi } from "vitest";
import { loadSecret, decodeSecret } from "./keys";
import {
  assertDevnet,
  assertDevnetGenesis,
  devnetGenesis,
  getUmi,
} from "./umi";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("requires an explicit Devnet cluster before network access", async () => {
  vi.stubEnv("SOLANA_CLUSTER", "mainnet-beta");
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  await expect(getUmi()).rejects.toThrow("SOLANA_CLUSTER=devnet");
  expect(() => assertDevnet(undefined)).toThrow();
  expect(fetcher).not.toHaveBeenCalled();
});

it("rejects a mismatched RPC genesis even when configured as devnet", async () => {
  vi.stubEnv("SOLANA_CLUSTER", "devnet");
  vi.stubGlobal(
    "fetch",
    vi.fn((_input: URL, init: RequestInit) => {
      const { id } = JSON.parse(String(init.body)) as { id: string };
      return Promise.resolve(
        Response.json({ jsonrpc: "2.0", id, result: "another-genesis" }),
      );
    }),
  );
  await expect(getUmi()).rejects.toThrow("not Solana Devnet");
  expect(() => assertDevnetGenesis(devnetGenesis)).not.toThrow();
});

it("loads valid byte-array and base58 keys and rejects inconsistent ed25519 pairs", () => {
  const generated = nacl.sign.keyPair().secretKey;
  expect(
    loadSecret("buyer", { DEMO_BUYER_SECRET_KEY: bs58.encode(generated) }),
  ).toEqual(generated);
  expect(decodeSecret(JSON.stringify(Array.from(generated)))).toEqual(
    generated,
  );
  generated[63] = (generated[63] ?? 0) ^ 1;
  expect(() => decodeSecret(bs58.encode(generated))).toThrow("invalid");
});
