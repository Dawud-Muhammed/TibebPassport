import { expect, test } from "@playwright/test";

test("the app boots and exposes its Devnet health status", async ({ page, request }) => {
  const home = await page.goto("/");
  expect(home?.ok()).toBe(true);
  await expect(page.locator("main")).toBeVisible();
  const health = await request.get("/api/health");
  expect(health.ok()).toBe(true);
  expect(await health.json()).toMatchObject({ cluster: "devnet" });
});
