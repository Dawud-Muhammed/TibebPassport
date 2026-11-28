import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("health", () => {
  it("checks the selected Devnet service and reports only public status", async () => {
    vi.stubEnv("SOLANA_CLUSTER", "devnet");
    vi.stubEnv("VERCEL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    const fetch = vi
      .fn()
      .mockResolvedValue(
        Response.json({ jsonrpc: "2.0", id: 1, result: "ok" }),
      );
    vi.stubGlobal("fetch", fetch);
    const response = await GET(new Request("http://localhost:3000/api/health"));
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(await response.json()).toEqual({
      version: expect.any(String),
      cluster: "devnet",
      storeDriver: "json",
      rpcResponds: true,
    });
    expect(fetch).toHaveBeenCalledOnce();
  });
  it("retries only a failed read-only transport using the original deadline", async () => {
    vi.stubEnv("SOLANA_CLUSTER", "devnet");
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("fetch failed"))
      .mockResolvedValueOnce(
        Response.json({ jsonrpc: "2.0", id: 1, result: "ok" }),
      );
    vi.stubGlobal("fetch", fetch);
    expect(
      await (await GET(new Request("http://localhost:3000/api/health"))).json(),
    ).toMatchObject({ rpcResponds: true });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(fetch.mock.calls[0]?.[1].signal).toBe(
      fetch.mock.calls[1]?.[1].signal,
    );
    expect(JSON.parse(fetch.mock.calls[1]?.[1].body).method).toBe("getHealth");
  });
  it("identifies the bundled catalog on Vercel without Upstash", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    const response = await GET(new Request("http://localhost:3000/api/health"));
    expect(await response.json()).toMatchObject({ storeDriver: "snapshot" });
  });
  it("reports network unavailability and still serves application status", async () => {
    vi.stubEnv("SOLANA_CLUSTER", "devnet");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(
      await (await GET(new Request("http://localhost:3000/api/health"))).json(),
    ).toMatchObject({ rpcResponds: false });
  });
});
