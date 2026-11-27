import { expect, test } from "@playwright/test";

test("serves a readable bilingual shell at 360px", async ({ page, context, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await context.addCookies([{ name: "tibeb-locale", value: "am", url: baseURL! }]);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "am");
  await expect(page.locator("h1")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await expect(page.locator('nav a[href="/scan"]:visible').first()).toBeVisible();
});

test("leaves the developer kit out of production", async ({ request }) => {
  expect((await request.get("/kit")).status()).toBe(404);
});
