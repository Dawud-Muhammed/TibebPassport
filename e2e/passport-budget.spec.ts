import { gzipSync } from "node:zlib";
import { expect, test, type Response } from "@playwright/test";

const missing = "11111111111111111111111111111111";
const records = process.env.PASSPORT_BUDGET_ADDRESS
  ? [missing, process.env.PASSPORT_BUDGET_ADDRESS]
  : [missing];

for (const address of new Set(records)) {
  test(`initial passport JavaScript stays within 170 KB gzip · ${address}`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(75_000);
    const scripts = new Map<string, Response>();
    page.on("response", (response) => {
      if (response.request().resourceType() === "script" && response.ok()) {
        scripts.set(response.url(), response);
      }
    });
    await page.goto(`/p/${address}`, { waitUntil: "load" });
    await expect(
      page.getByRole("heading", { name: "Checks", exact: true }),
    ).toBeVisible({ timeout: 45_000 });
    const proofButton = page
      .locator('main button[aria-haspopup="dialog"]')
      .first();
    await proofButton.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    if (address !== missing)
      await expect(
        page.getByText("Made by", { exact: true }).first(),
      ).toBeVisible();
    const inline = await page.locator("script:not([src])").allTextContents();
    const bundles = await Promise.all(
      [...scripts.values()].map((response) => response.body()),
    );
    for (const bytes of bundles) {
      expect(bytes.includes("wallet-standard:app-ready")).toBe(false);
    }
    const externalBytes = bundles.reduce(
      (sum, bytes) => sum + gzipSync(bytes).length,
      0,
    );
    const inlineBytes = gzipSync(inline.join("\n")).length;
    const total = externalBytes + inlineBytes;
    console.log(
      `Passport JS ${address}: ${externalBytes} external + ${inlineBytes} inline = ${total} bytes gzip`,
    );
    await testInfo.attach("initial-javascript.json", {
      body: JSON.stringify(
        {
          address,
          externalBytes,
          inlineBytes,
          total,
          scripts: [...scripts.keys()],
        },
        null,
        2,
      ),
      contentType: "application/json",
    });
    expect(scripts.size).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(170_000);
  });
}

test("generates a 1200 × 630 passport PNG and offers a recovery action on a missing page", async ({
  request,
  page,
}) => {
  const address = process.env.PASSPORT_BUDGET_ADDRESS ?? missing;
  const response = await request.get(`/p/${address}/opengraph-image`);
  expect(response.ok()).toBe(true);
  expect(response.headers()["content-type"]).toContain("image/png");
  const image = await response.body();
  expect(image.subarray(1, 4).toString()).toBe("PNG");
  expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
  expect((await page.goto("/absent-passport-page"))?.status()).toBe(404);
  await expect(page.locator('main a[href="/scan"]')).toBeVisible();
});
