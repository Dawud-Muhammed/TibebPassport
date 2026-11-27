import { expect, test } from "@playwright/test";

test("opens the public home page", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  expect(response?.headers()["content-security-policy"]).toContain("nonce-");
  await expect(page.locator("main h1")).toBeVisible();
});
