import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { beforeAll, afterAll, it, expect } from "vitest";
import { fetchStoryText, storyUrl, UnsafeStoryError } from "./story-fetch";

const attempts = new Map<string, number>();
const server = createServer((req, res) => {
  const route = req.url ?? "",
    count = (attempts.get(route) ?? 0) + 1;
  attempts.set(route, count);
  if ((route.endsWith("/reset") && count === 1) || route.endsWith("/offline")) {
    req.socket.destroy();
    return;
  }
  if (route.endsWith("/busy") && count === 1) {
    res.writeHead(503);
    res.end();
    return;
  }
  if (route.endsWith("/missing")) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader("Content-Type", "application/json");
  if (req.url?.endsWith("/large")) {
    res.write("{");
    res.end("x".repeat(65536));
    return;
  }
  if (req.url?.endsWith("/redirect")) {
    res.writeHead(302, { Location: "/api/metadata/good" });
    res.end();
    return;
  }
  res.end('{"name":"test"}');
});
let origin: string;
beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
});
afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((error) => (error ? reject(error) : resolve())),
  );
});
it("restricts metadata to the configured origin and exact metadata path", () => {
  const own = "https://passport.example";
  expect(storyUrl(own + "/api/metadata/ok", own, false).url.pathname).toBe(
    "/api/metadata/ok",
  );
  for (const target of [
    "https://other.example/api/metadata/ok",
    own + "/api/health",
    own + "/api/metadata/x?url=x",
    "https://u@passport.example/api/metadata/ok",
    own + "/api/metadata/x%2Fy",
    "http://169.254.169.254/api/metadata/ok",
  ])
    expect(() => storyUrl(target, own, false)).toThrow(UnsafeStoryError);
  for (const host of [
    "192.168.1.1",
    "127.0.0.1",
    "[::1]",
    "[fd00::1]",
    "[::ffff:127.0.0.1]",
  ]) {
    const ipOrigin = "https://" + host;
    expect(() =>
      storyUrl(ipOrigin + "/api/metadata/x", ipOrigin, false),
    ).toThrow(UnsafeStoryError);
  }
});
it("allows the explicit local origin, rejects redirects and enforces the streamed byte cap", async () => {
  await expect(
    fetchStoryText(origin + "/api/metadata/good", origin, true),
  ).resolves.toBe('{"name":"test"}');
  await expect(
    fetchStoryText(origin + "/api/metadata/good", origin, false),
  ).rejects.toThrow(UnsafeStoryError);
  await expect(
    fetchStoryText(origin + "/api/metadata/redirect", origin, true),
  ).rejects.toThrow(/Redirect/);
  await expect(
    fetchStoryText(origin + "/api/metadata/large", origin, true),
  ).rejects.toThrow(/64 KB/);
});

it("opens a fresh connection after a reset or temporary server failure and reads the complete story", async () => {
  for (const route of ["/api/metadata/reset", "/api/metadata/busy"]) {
    await expect(fetchStoryText(origin + route, origin, true)).resolves.toBe(
      '{"name":"test"}',
    );
    expect(attempts.get(route)).toBe(2);
  }
});
it("stops after a second transient failure and never retries unsafe or missing documents", async () => {
  await expect(
    fetchStoryText(origin + "/api/metadata/offline", origin, true),
  ).rejects.toThrow();
  expect(attempts.get("/api/metadata/offline")).toBe(2);
  await expect(
    fetchStoryText(origin + "/api/metadata/missing", origin, true),
  ).rejects.toThrow();
  expect(attempts.get("/api/metadata/missing")).toBe(1);
  for (const name of ["large", "redirect"]) {
    const path = "/api/metadata/" + name,
      before = attempts.get(path) ?? 0;
    await expect(
      fetchStoryText(origin + path, origin, true),
    ).rejects.toBeInstanceOf(UnsafeStoryError);
    expect(attempts.get(path)).toBe(before + 1);
  }
});
