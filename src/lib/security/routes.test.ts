import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST as session } from "@/app/api/coop/session/route";
import { GET as health } from "@/app/api/health/route";
import { POST as register } from "@/app/api/items/route";
import { POST as listing } from "@/app/api/items/[id]/listing/route";
import { GET as holdings } from "@/app/api/me/route";
import { GET as media } from "@/app/api/media/[id]/route";
import { GET as metadata } from "@/app/api/metadata/[id]/route";
import { GET as passport } from "@/app/api/passport/[address]/route";
import { GET as qr } from "@/app/api/qr/[address]/route";
import { POST as confirm } from "@/app/api/purchase/confirm/route";
import { POST as prepare } from "@/app/api/purchase/prepare/route";

const site = "https://tibeb.example";
const params = (id: string) => ({ params: Promise.resolve({ id }) });
const addressParams = (address: string) => ({
  params: Promise.resolve({ address }),
});
const posts = [
  ["session", session],
  ["registration", register],
  ["listing", (r: Request) => listing(r, params("sample-scarf"))],
  ["prepare purchase", prepare],
  ["confirm purchase", confirm],
] as const;
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", site);
  vi.stubEnv("COOP_ACCESS_CODE", "");
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValue(new Error("Unexpected network access")),
  );
  vi.spyOn(console, "info").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each(posts)(
  "%s requires a matching origin and typed, bounded JSON before running an action",
  async (_name, action) => {
    const make = (value: unknown, origin: string | null) =>
      new Request(site, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(origin && { origin }),
        },
        body: JSON.stringify(value),
      });
    for (const origin of [null, "https://other.example"]) {
      const response = await action(make({}, origin));
      expect(response.status).toBe(403);
    }
    for (const value of [null, true, [], { unexpected: "field" }]) {
      const response = await action(make(value, site));
      expect(response.status).toBe(400);
    }
    expect(fetch).not.toHaveBeenCalled();
  },
);

it("rejects invalid public identifiers and wallet parameters without calling any network", async () => {
  const req = new Request(site);
  for (const value of ["", "an invalid identifier", "x".repeat(100)]) {
    const keyed = params(value),
      addressed = addressParams(value);
    const walletUrl = new URL("/api/me", site);
    walletUrl.searchParams.set("wallet", value);
    const responses = await Promise.all([
      media(req, keyed),
      metadata(req, keyed),
      passport(req, addressed),
      qr(req, addressed),
      holdings(new Request(walletUrl)),
    ]);
    expect(responses.map((r) => r.status)).toEqual([400, 400, 400, 400, 400]);
    const write = new Request(site, {
      method: "POST",
      headers: { origin: site, "content-type": "application/json" },
      body: '{"listed":true}',
    });
    expect((await listing(write, keyed)).status).toBe(400);
  }
  expect(fetch).not.toHaveBeenCalled();
});

it("applies the health endpoint origin policy before contacting the configured RPC", async () => {
  const response = await health(
    new Request(site + "/api/health", {
      headers: { origin: "https://other.example" },
    }),
  );
  expect(response.status).toBe(403);
  expect(fetch).not.toHaveBeenCalled();
});
