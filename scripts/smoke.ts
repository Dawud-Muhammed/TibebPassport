import { parseArgs } from "node:util";
import { z } from "zod";
import packageInfo from "../package.json";
import { sampleItemId } from "../seed/demo";
import { hashStoryDocument } from "../src/lib/domain/canonical";
import {
  addressSchema,
  storyDocumentSchema,
  verificationReportSchema,
} from "../src/lib/domain/schemas";
import { verifyVouch, vouchMessage } from "../src/lib/domain/vouch";
import { isRawStory } from "../src/lib/security/story-fetch";
import { invokedDirectly } from "./command";

export const smokePages: Record<string, string> = {
  "/": "Know who made it.",
  "/shop": "Shop",
  "/stories": "Stories",
  "/cart": "Your cart",
  "/orders": "Orders",
  "/saved": "Saved crafts",
  "/account": "Your account",
  "/apply": "Sell with your cooperative",
  "/privacy": "Privacy",
  ["/shop/" + sampleItemId]: "Entoto cotton netela",
  "/scan": "Scan a craft tag",
  "/demo": "Try a scarf passport",
  "/me": "My Passports",
  "/coop": "For makers",
  "/coop/items": "Our crafts",
  "/coop/items/new": "Create a passport",
  "/p/11111111111111111111111111111111": "Maker’s story unavailable",
  "/receipt/invalid": "Receipt unavailable",
};

const healthSchema = z.strictObject({
  version: z.literal(packageInfo.version),
  cluster: z.literal("devnet"),
  storeDriver: z.enum(["json", "upstash", "snapshot"]),
  rpcResponds: z.literal(true),
});

class SmokeFailure extends Error {}

function requireCheck(value: unknown, message: string): asserts value {
  if (!value) throw new SmokeFailure(message);
}

function siteOrigin(value: string) {
  const url = new URL(value);
  requireCheck(
    ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      url.pathname === "/",
    "Pass a site origin without a path, credentials, query or fragment.",
  );
  return url.origin;
}

function securityHeaders(headers: Headers) {
  for (const [key, value] of Object.entries({
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "strict-origin-when-cross-origin",
    "permissions-policy": "camera=(self), microphone=(), geolocation=()",
  }))
    requireCheck(headers.get(key) === value, "Unexpected " + key + " header.");
  requireCheck(
    /\bmax-age=[1-9]\d*/i.test(headers.get("strict-transport-security") ?? ""),
    "Missing HSTS.",
  );
  const directives = (headers.get("content-security-policy") ?? "")
    .split(";")
    .map((directive) => directive.trim());
  requireCheck(
    [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'none'",
      "frame-ancestors 'none'",
    ].every((rule) => directives.includes(rule)),
    "Missing content security restrictions.",
  );
  const scripts =
    directives.find((directive) => directive.startsWith("script-src ")) ?? "";
  requireCheck(
    /'nonce-[A-Za-z0-9+/=]+'/.test(scripts) &&
      scripts.includes("'strict-dynamic'") &&
      !scripts.includes("'unsafe-inline'") &&
      !scripts.includes("'unsafe-eval'"),
    "Expected a production script nonce policy.",
  );
}

type SmokeOptions = {
  url: string;
  readiness?: boolean;
  canonicalUrl?: string;
  preview?: boolean;
  bypassSecret?: string;
  request?: typeof fetch;
};
export async function smoke({
  url,
  readiness = false,
  canonicalUrl = url,
  preview = false,
  bypassSecret,
  request = fetch,
}: SmokeOptions) {
  const origin = siteOrigin(url);
  const canonical = siteOrigin(canonicalUrl);
  // All requests below use this operator-supplied origin, including requests
  // for assets discovered in documents. Redirects are never followed.
  const protectedPreview =
    preview ||
    (canonical !== origin && new URL(origin).hostname.endsWith(".vercel.app"));
  requireCheck(
    !protectedPreview || origin.startsWith("https://"),
    "A protected preview requires HTTPS.",
  );
  const headers =
    protectedPreview && bypassSecret
      ? { "x-vercel-protection-bypass": bypassSecret }
      : undefined;
  const failures: string[] = [];
  const passed: string[] = [];
  const pending: { id: string; stage: "seed" | "registration" }[] = [];
  const addresses = new Set<string>();

  async function check(name: string, test: () => Promise<void>) {
    try {
      await test();
      passed.push(name);
    } catch (error) {
      failures.push(
        name +
          " — " +
          (error instanceof SmokeFailure
            ? error.message
            : "Request failed or returned unreadable data."),
      );
    }
  }
  async function get(
    path: string,
    type: "text/html" | "application/json",
    allowMissing = false,
    allowCooperativeGate = false,
  ) {
    const response = await request(new URL(path, origin), {
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(30_000),
      cache: "no-store",
    });
    if (allowCooperativeGate && response.status === 307) {
      const location = response.headers.get("location");
      requireCheck(
        location && new URL(location, origin).href === origin + "/coop",
        "Unexpected cooperative sign-in destination.",
      );
      securityHeaders(response.headers);
      return response;
    }
    requireCheck(
      response.status === 200 || (allowMissing && response.status === 404),
      "HTTP " + response.status + " on " + path,
    );
    securityHeaders(response.headers);
    requireCheck(
      response.headers
        .get("content-type")
        ?.split(";")[0]
        ?.trim()
        .toLowerCase() === type,
      "Unexpected content type at " + path,
    );
    return response;
  }
  async function page(path: string, address?: string) {
    const protectedPage = path === "/coop/items" || path === "/coop/items/new";
    const response = await get(path, "text/html", false, protectedPage);
    if (response.status === 307) {
      const gate = await get("/coop", "text/html");
      const html = await gate.text();
      requireCheck(
        /<h1[^>]*>For makers<\/h1>/i.test(html) &&
          /type="password"/i.test(html),
        "Expected the cooperative sign-in form.",
      );
      return;
    }
    const html = await response.text();
    const title = /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1] ?? "";
    requireCheck(
      /Tibeb Passport/i.test(title) &&
        (path !== "/shop" || /shop/i.test(title)) &&
        (path !== "/scan" || /scan/i.test(title)) &&
        /<main(?:\s|>)/i.test(html) &&
        /<h1(?:\s|>)/i.test(html) &&
        !html.includes('id="__next_error__"'),
      "Expected the Tibeb page and a primary heading.",
    );
    const heading = /<h1\b[^>]*>([\s\S]*?)<\/h1>/i
      .exec(html)?.[1]
      ?.replace(/<[^>]+>/g, "")
      .trim();
    const expected = smokePages[path];
    if (expected)
      requireCheck(
        heading === expected,
        "Expected this page's heading: " + expected,
      );
    if (address)
      requireCheck(
        html.includes(address),
        "HTML does not identify the requested passport.",
      );
  }
  await Promise.all([
    check("/api/health", async () => {
      const response = await get("/api/health", "application/json");
      requireCheck(
        healthSchema.safeParse(await response.json()).success,
        "Expected this app version, Devnet, a known store, and responsive RPC.",
      );
    }),
    ...Object.keys(smokePages).map((path) => check(path, () => page(path))),
  ]);
  for (const [id, forged] of [
    [sampleItemId, false],
    [sampleItemId + "-lookalike", true],
  ] as const) {
    const path = "/api/metadata/" + id;
    await check(id, async () => {
      const response = await get(path, "application/json", readiness);
      const json: unknown = await response.json();
      if (readiness && response.status === 404) {
        requireCheck(
          z
            .object({ error: z.object({ code: z.literal("STORY_MISSING") }) })
            .safeParse(json).success,
          "Unexpected missing-story response.",
        );
        pending.push({ id, stage: "seed" });
        return;
      }
      const parsed = storyDocumentSchema.safeParse(json);
      requireCheck(parsed.success, "Invalid Tibeb story document.");
      const doc = parsed.data;
      requireCheck(
        doc.tibeb.craft.id === id && doc.tibeb.sampleData,
        "Unexpected or unlabelled sample record.",
      );
      const docUrl = new URL(doc.external_url);
      const address = docUrl.pathname.slice(3);
      requireCheck(
        addressSchema.safeParse(address).success &&
          docUrl.href === canonical + "/p/" + address &&
          new URL(doc.image).origin === canonical,
        "Metadata has the wrong passport address or canonical origin.",
      );
      requireCheck(
        !addresses.has(address),
        "The two records must identify distinct assets.",
      );
      addresses.add(address);
      await page("/p/" + address, address);
      const reportResponse = await get(
        "/api/passport/" + address,
        "application/json",
      );
      const parsedReport = verificationReportSchema.safeParse(
        await reportResponse.json(),
      );
      requireCheck(
        parsedReport.success && parsedReport.data.address === address,
        "Invalid verification report for this passport.",
      );
      const report = parsedReport.data;
      const missingAccount =
        report.verdict === "unverified" &&
        report.owner === null &&
        Object.keys(report.proof).length === 0 &&
        report.checks.every(({ id, status }) =>
          id === "asset_on_chain" ? status === "fail" : status === "unknown",
        );
      if (readiness && missingAccount) {
        requireCheck(
          isRawStory(json) &&
            verifyVouch(
              doc.tibeb.vouch,
              vouchMessage(
                address,
                hashStoryDocument(json),
                doc.tibeb.maker.id,
              ),
              doc.tibeb.cooperative.wallet,
            ),
          "The staged story must have a valid signature covering its original contents.",
        );
        pending.push({ id, stage: "registration" });
        return;
      }
      requireCheck(
        report.proof.metadataUri === canonical + path && !!report.owner,
        "Expected the on-chain owner and canonical metadata URI.",
      );
      if (forged) {
        const statuses = Object.fromEntries(
          report.checks.map((row) => [row.id, row.status]),
        );
        requireCheck(
          report.verdict === "unverified" &&
            statuses.asset_on_chain === "pass" &&
            statuses.issuer_verified === "fail",
          "Expected a recorded lookalike with a failed cooperative check.",
        );
      } else {
        requireCheck(
          report.verdict === "verified",
          "Expected the sample passport to verify on Devnet.",
        );
      }
    });
  }
  return {
    origin,
    readiness,
    passed: passed.filter((entry) => !pending.some(({ id }) => id === entry)),
    pending,
    failures,
  };
}

async function main() {
  const { values } = parseArgs({
    options: {
      url: { type: "string" },
      "canonical-url": { type: "string" },
      readiness: { type: "boolean", default: false },
      preview: { type: "boolean", default: false },
    },
  });
  requireCheck(
    values.url,
    "Usage: pnpm smoke --url <site-origin> [--canonical-url <production-origin>] [--preview] [--readiness]",
  );
  const result = await smoke({
    url: values.url,
    canonicalUrl: values["canonical-url"],
    readiness: values.readiness,
    preview: values.preview,
    bypassSecret: process.env.VERCEL_AUTOMATION_BYPASS_SECRET,
  });
  console.log(
    (result.readiness ? "Deployment readiness" : "Strict release smoke") +
      " · " +
      result.origin,
  );
  for (const entry of result.passed) console.log("PASS", entry);
  for (const { id, stage } of result.pending)
    console.log(
      stage === "registration"
        ? "AWAITING DEVNET REGISTRATION"
        : "AWAITING SEED",
      id,
    );
  for (const entry of result.failures) console.error("FAIL", entry);
  if (result.failures.length) process.exitCode = 1;
  else
    console.log(
      result.readiness
        ? "Readiness checks passed. Run strict smoke after seeding to verify the release."
        : "Strict release smoke passed for both Devnet passports.",
    );
}

if (invokedDirectly(import.meta.url))
  void main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Smoke failed.");
    process.exitCode = 1;
  });
