import { NextRequest } from "next/server";
import { afterEach, expect, it, vi } from "vitest";
import { proxy } from "./proxy";

afterEach(() => vi.unstubAllEnvs());

it("generates fresh matching request and response script nonces", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("SOLANA_RPC_URL", "https://rpc.example/route?key=hidden");
  const request = new NextRequest("https://passport.example/");
  const headers = proxy(request).headers;
  const nonce = headers.get("x-middleware-request-x-nonce");
  expect(nonce).toBeTruthy();
  const csp = headers.get("Content-Security-Policy");
  expect(csp).toContain(`'nonce-${nonce}'`);
  expect(csp).toBe(headers.get("x-middleware-request-content-security-policy"));
  expect(csp).toContain(
    "connect-src 'self' https://rpc.example wss://rpc.example",
  );
  expect(csp).not.toMatch(/unsafe-|hidden/);
  expect(proxy(request).headers.get("Content-Security-Policy")).not.toBe(csp);
});

it("allows the local Rive WebAssembly player on its film document", () => {
  vi.stubEnv("NODE_ENV", "production");
  for (const path of [
    "/film",
    "/film/",
    "/film/woven-mark.riv",
    "/",
    "/admin/login",
  ]) {
    const policy = proxy(
      new NextRequest("https://passport.example" + path),
    ).headers.get("Content-Security-Policy");
    expect(policy?.includes("'wasm-unsafe-eval'")).toBe(
      path === "/film" || path === "/film/",
    );
    expect(
      policy?.includes("gv/jBVmnD9LQSRVG0n8AQ31cGwpFmZCCHvcOF0Z+Em8="),
    ).toBe(path === "/film" || path === "/film/");
    expect(policy).not.toContain("'unsafe-eval'");
  }
});
