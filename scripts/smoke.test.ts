import bs58 from "bs58";
import nacl from "tweetnacl";
import { expect, it } from "vitest";
import packageInfo from "../package.json";
import { sampleCooperative, sampleItem, sampleMaker } from "../seed/demo";
import { hashStoryDocument } from "../src/lib/domain/canonical";
import { checkIds } from "../src/lib/domain/schemas";
import { buildStoryDocument } from "../src/lib/domain/story";
import { signVouch, vouchMessage } from "../src/lib/domain/vouch";
import { smoke } from "./smoke";

const origin = "https://qa.tibeb.test";
const testIssuer = nacl.sign.keyPair();
const coop = sampleCooperative(bs58.encode(testIssuer.publicKey));
const headers = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self' 'nonce-eHl6' 'strict-dynamic'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  "Strict-Transport-Security": "max-age=31536000",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
};
const json = (value: unknown, status = 200) =>
  Response.json(value, { status, headers });
const page = (content: string) =>
  new Response(
    "<title>Tibeb Passport · " +
      content +
      "</title><main><h1>" +
      content +
      "</h1></main>",
    { headers: { ...headers, "Content-Type": "text/html; charset=utf-8" } },
  );

function fixture(canonical = origin) {
  const routes = new Map<string, Response>([
    [
      "/api/health",
      json({
        version: packageInfo.version,
        cluster: "devnet",
        storeDriver: "snapshot",
        rpcResponds: true,
      }),
    ],
    ...Object.entries({
      "/": "Know who made it.",
      "/scan": "Scan a hang tag.",
      "/shop": "Shop",
      "/demo": "Follow one scarf’s passport",
      "/shop/entoto-cotton-netela": "Entoto cotton netela",
      "/me": "My Passports",
      "/coop": "Cooperative Console",
      "/coop/items": "Craft register",
      "/coop/items/new": "Register a craft",
      "/p/11111111111111111111111111111111": "Passport lookup",
      "/receipt/invalid": "Receipt unavailable",
    }).map(([path, heading]): [string, Response] => [path, page(heading)]),
  ]);
  const samples = [false, true].map((forged) => {
    const address = bs58.encode(new Uint8Array(32).fill(forged ? 42 : 21));
    const id = sampleItem.id + (forged ? "-lookalike" : "");
    const metaPath = "/api/metadata/" + id;
    const verifier = "/api/passport/" + address;
    const doc = buildStoryDocument({
      item: { ...sampleItem, id },
      maker: sampleMaker,
      cooperative: coop,
      origin: canonical,
      assetAddress: address,
    });
    const report = {
      address,
      owner: coop.wallet,
      verdict: forged ? "unverified" : "verified",
      checkedAt: new Date().toISOString(),
      checks: checkIds.map((id) => ({
        id,
        status: forged && id === "issuer_verified" ? "fail" : "pass",
        explanation: { en: "Test", am: "ሙከራ" },
      })),
      proof: { metadataUri: canonical + metaPath },
    };
    routes.set(metaPath, json(doc));
    routes.set(verifier, json(report));
    routes.set("/p/" + address, page(address));
    return { metaPath, verifier, doc, report };
  });
  const request: typeof fetch = async (url, options) => {
    expect(url).toBeInstanceOf(URL);
    const target = new URL(String(url));
    expect(target.origin).toBe(origin);
    expect(options?.redirect).toBe("manual");
    return routes.get(target.pathname)?.clone() ?? json({}, 404);
  };
  return { samples, routes, request };
}

it("discovers two distinct assets from canonical metadata and checks both pages and reports at the deployment", async () => {
  const canonical = "https://canonical.tibeb.test";
  const { request } = fixture(canonical);
  const result = await smoke({ url: origin, canonicalUrl: canonical, request });
  expect(result.failures).toEqual([]);
  expect(result.passed).toHaveLength(14);
  expect(result.pending).toEqual([]);
});

it("accepts only an explicit missing story in readiness and keeps strict release checks failing until seeded", async () => {
  const { samples, routes, request } = fixture();
  for (const entry of samples)
    routes.set(entry.metaPath, json({ error: { code: "STORY_MISSING" } }, 404));
  expect((await smoke({ url: origin, request })).failures).toHaveLength(2);
  const early = await smoke({ url: origin, request, readiness: true });
  expect(early.pending).toHaveLength(2);
  expect(early.failures).toEqual([]);
  routes.set(samples[0]!.metaPath, json({ error: { code: "NOT_FOUND" } }, 404));
  expect(
    (await smoke({ url: origin, request, readiness: true })).failures,
  ).toHaveLength(1);
});

it("recognizes signed staged metadata only when the connected chain reports that the account is missing", async () => {
  const { samples, routes, request } = fixture();
  const sample = samples[0]!;
  const signed = structuredClone(sample.doc);
  signed.tibeb.vouch = signVouch(
    vouchMessage(
      sample.report.address,
      hashStoryDocument(signed),
      signed.tibeb.maker.id,
    ),
    testIssuer.secretKey,
  );
  const absent = {
    ...sample.report,
    verdict: "unverified",
    owner: null,
    proof: {},
    checks: sample.report.checks.map((row) => ({
      ...row,
      status: row.id === "asset_on_chain" ? "fail" : "unknown",
    })),
  };
  routes.set(sample.metaPath, json(signed));
  routes.set(sample.verifier, json(absent));
  const staged = await smoke({ url: origin, request, readiness: true });
  expect(staged.pending).toEqual([
    { id: sampleItem.id, stage: "registration" },
  ]);
  expect(staged.failures).toEqual([]);
  expect((await smoke({ url: origin, request })).failures).toHaveLength(1);

  routes.set(
    sample.verifier,
    json({
      ...absent,
      verdict: "unavailable",
      checks: absent.checks.map((row) => ({ ...row, status: "unknown" })),
    }),
  );
  expect(
    (await smoke({ url: origin, request, readiness: true })).failures,
  ).toHaveLength(1);
  routes.set(sample.verifier, json(absent));
  routes.set(
    sample.metaPath,
    json({ ...signed, description: signed.description + " " }),
  );
  expect(
    (await smoke({ url: origin, request, readiness: true })).failures.join(" "),
  ).toContain("valid signature");
});

it("rejects a foreign metadata origin and an arbitrary missing or unverified forgery", async () => {
  const { samples, routes, request } = fixture();
  const [sample, forgery] = samples;
  routes.set(
    sample!.metaPath,
    json({
      ...sample!.doc,
      external_url: "https://foreign.test/p/" + sample!.report.address,
    }),
  );
  routes.set(
    forgery!.verifier,
    json({
      ...forgery!.report,
      checks: forgery!.report.checks.map((row) => ({
        ...row,
        status: row.id === "asset_on_chain" ? "fail" : "unknown",
      })),
    }),
  );
  const result = await smoke({ url: origin, request });
  expect(result.failures).toHaveLength(2);
  expect(result.failures.join(" ")).toContain("canonical origin");
  expect(result.failures.join(" ")).toContain("failed cooperative check");
});

it("fails readiness for app or infrastructure errors, redirects, missing headers and stale releases", async () => {
  const { routes, request } = fixture();
  routes.set("/", new Response("", { status: 307 }));
  routes.set(
    "/shop",
    new Response("<main><h1>Error</h1></main>", {
      headers: { "Content-Type": "text/html" },
    }),
  );
  routes.set(
    "/scan",
    new Response("<html>Provider login</html>", {
      headers: { ...headers, "Content-Type": "text/html" },
    }),
  );
  routes.set(
    "/api/health",
    json({
      version: "outdated",
      cluster: "devnet",
      storeDriver: "snapshot",
      rpcResponds: true,
    }),
  );
  expect(
    (await smoke({ url: origin, readiness: true, request })).failures,
  ).toHaveLength(4);
});

it("sends preview authentication only to the supplied HTTPS preview and redacts transport failures", async () => {
  const preview = "https://tibeb-preview.vercel.app";
  const canonical = "https://tibeb.test";
  const credential = "synthetic-test-value";
  const seen: string[] = [];
  const request: typeof fetch = async (url, options) => {
    const target = new URL(String(url));
    const value = new Headers(options?.headers).get(
      "x-vercel-protection-bypass",
    );
    expect(value).toBe(target.origin === preview ? credential : null);
    expect(options?.redirect).toBe("manual");
    seen.push(target.origin);
    throw new Error(credential);
  };
  const result = await smoke({
    url: preview,
    canonicalUrl: canonical,
    request,
    bypassSecret: credential,
  });
  expect(new Set(seen)).toEqual(new Set([preview]));
  expect(result.failures).toHaveLength(14);
  expect(result.failures.join(" ")).not.toContain(credential);
  seen.length = 0;
  const ordinary = await smoke({
    url: origin,
    request,
    bypassSecret: credential,
  });
  expect(new Set(seen)).toEqual(new Set([origin]));
  expect(ordinary.failures).toHaveLength(14);
});

it("requires the actual app HTML on core routes before seeding and recognizes an authenticated console gate", async () => {
  const { routes, request } = fixture();
  routes.set(
    "/shop/entoto-cotton-netela",
    new Response("FUNCTION_INVOCATION_FAILED", { status: 500 }),
  );
  routes.set("/me", page("Shop"));
  for (const path of ["/coop/items", "/coop/items/new"])
    routes.set(
      path,
      new Response(null, {
        status: 307,
        headers: { ...headers, location: "/coop" },
      }),
    );
  routes.set(
    "/coop",
    new Response(
      '<title>Tibeb Passport</title><main><h1>Cooperative Console</h1><input type="password"></main>',
      { headers: { ...headers, "content-type": "text/html" } },
    ),
  );
  const result = await smoke({ url: origin, readiness: true, request });
  expect(result.failures).toHaveLength(2);
  expect(result.failures.join(" ")).toContain("HTTP 500");
  expect(result.failures.join(" ")).toContain("My Passports");
  routes.set(
    "/coop/items",
    new Response(null, {
      status: 307,
      headers: { ...headers, location: "https://wrong.example/" },
    }),
  );
  expect(
    (await smoke({ url: origin, readiness: true, request })).failures,
  ).toHaveLength(3);
});
