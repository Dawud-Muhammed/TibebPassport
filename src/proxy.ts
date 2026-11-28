import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(
    crypto.getRandomValues(new Uint8Array(18)),
  ).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  // Provider paths and query parameters can contain credentials. Expose only the origins.
  const rpc = new URL(
    process.env.SOLANA_RPC_URL ?? "https://api.devnet.solana.com",
  );
  const websocket = new URL(rpc.origin);
  websocket.protocol = rpc.protocol === "https:" ? "wss:" : "ws:";
  const film = request.nextUrl.pathname.replace(/\/$/, "") === "/film";
  // Remotion Player 4.0.547 inserts this fixed preview stylesheet on activation.
  const filmStyle = film
    ? " 'sha256-gv/jBVmnD9LQSRVG0n8AQ31cGwpFmZCCHvcOF0Z+Em8='"
    : "";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${film ? " 'wasm-unsafe-eval'" : ""}${dev ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' ${dev ? "'unsafe-inline'" : `'nonce-${nonce}'${filmStyle}`}`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self' ${rpc.origin} ${websocket.origin}`,
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", csp);
  headers.set("x-nonce", nonce);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
