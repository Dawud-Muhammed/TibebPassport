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

it("retries a temporary read failure, time-bounds each call and sends a write only once", async () => {
  vi.stubEnv("SOLANA_CLUSTER", "devnet");
  const calls: string[] = [];
  const timeout = vi.spyOn(AbortSignal, "timeout");
  vi.stubGlobal(
    "fetch",
    vi.fn((_input: RequestInfo | URL, options: RequestInit) => {
      const body = JSON.parse(String(options.body)) as {
        method: string;
        id: string | number;
      };
      calls.push(body.method);
      expect(options.signal).toBeInstanceOf(AbortSignal);
      if (body.method === "getGenesisHash" && calls.length === 2)
        return Promise.resolve(
          Response.json({ jsonrpc: "2.0", id: body.id, result: devnetGenesis }),
        );
      return Promise.resolve(new Response("Temporary outage", { status: 503 }));
    }),
  );
  try {
    const umi = await getUmi();
    // This mock transport never reaches a network or requests funds.
    await expect(
      umi.rpc.call("requestAirdrop", ["11111111111111111111111111111111", 1]),
    ).rejects.toThrow();
    expect(calls).toEqual([
      "getGenesisHash",
      "getGenesisHash",
      "requestAirdrop",
    ]);
    expect(timeout.mock.calls.filter(([ms]) => ms === 6000)).toHaveLength(3);
  } finally {
    timeout.mockRestore();
  }
});
