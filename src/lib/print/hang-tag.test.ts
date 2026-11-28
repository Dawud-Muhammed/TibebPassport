import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { honestClaims } from "@/lib/i18n";
import { hangTagSvg } from "./hang-tag";

it("prints a self-contained tag with the full claim and a deterministic woven border", async () => {
  const data = {
    locale: "en" as const,
    address: "11111111111111111111111111111111",
    url: "https://example.test/p/11111111111111111111111111111111",
    seed: "a340",
    title: "Test scarf",
    sample: true,
  };
  const svg = await hangTagSvg(data);
  expect(svg).toContain('width="50mm" height="90mm"');
  expect(svg).toContain(honestClaims.en);
  expect(svg).toContain(data.url);
  expect(svg).toContain('aria-label="1111111…1111111"');
  expect(svg).toContain('aria-label="Sample data · Solana Devnet"');
  expect(createHash("sha256").update(svg).digest("hex")).toMatchInlineSnapshot(
    `"59eda965cc25bf6ebc4d22aef29828d1ff9d89173a3daed0530e86913c78dc3b"`,
  );
  const am = await hangTagSvg({ ...data, locale: "am", title: 'ሻርፕ < & "' });
  expect(am).toContain(honestClaims.am);
  expect(am).toContain("&lt; &amp; &quot;");
  expect(Buffer.byteLength(am)).toBeLessThan(150000);
  expect(Buffer.byteLength(svg)).toBeLessThan(150000);
});
