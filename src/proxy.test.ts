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
