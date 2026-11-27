import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";
import { api, readJson } from "./api";

const site = "http://localhost:3000";
const schema = z.strictObject({ name: z.string().max(80) });
afterEach(() => vi.unstubAllEnvs());

function request(body: string, origin = site, type = "application/json") {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", site);
  return new Request(site + "/api/items", {
    method: "POST",
    headers: { origin, "content-type": type },
    body,
  });
}
async function run(req: Request) {
  return api(req, async () => Response.json(await readJson(req, schema, 90)));
}
it("accepts a same-origin JSON request and issues its own request id", async () => {
  const response = await run(request(JSON.stringify({ name: "Alem" })));
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ name: "Alem" });
  expect(response.headers.get("access-control-allow-origin")).toBe(site);
  expect(response.headers.get("x-request-id")).toMatch(/^[\w-]{36}$/);
});
it.each([
  ["{}", "https://elsewhere.example", "application/json", 403, "ORIGIN_DENIED"],
  ["{}", site, "text/plain", 415, "JSON_REQUIRED"],
  ["{", site, "application/json", 400, "INVALID_JSON"],
  ["x".repeat(91), site, "application/json", 413, "BODY_TOO_LARGE"],
  ['{"name":123}', site, "application/json", 400, "INVALID_INPUT"],
] as const)(
  "rejects an invalid request (%i)",
  async (body, origin, contentType, status, code) => {
    const response = await run(request(body, origin, contentType));
    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({
      error: { code, message: expect.any(String) },
    });
  },
);
it("returns a public error without leaking internal exception text", async () => {
  const response = await api(new Request(site), () => {
    throw new Error("private provider details");
  });
  expect(response.status).toBe(503);
  expect(await response.text()).not.toContain("private provider");
});
