import { expect, test } from "@playwright/test";

test("lets a visitor narrow the shop and recover from an empty search", async ({
  page,
}) => {
  await page.goto("/shop");
  await page.getByRole("searchbox").fill("tibeb-no-such-textile");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("No crafts match these filters.")).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page.locator(".gallery-card").first()).toBeVisible();
  await page.locator("summary").filter({ hasText: "Filters" }).click();
  await page.getByLabel("Minimum birr").fill("100000001");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByText("No crafts match these filters.")).toBeVisible();
});

test("keeps a long English or Amharic maker story inside a phone-sized page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/shop/entoto-cotton-netela");
  const story = page.locator(".shop-story p");
  for (const word of ["Handwoven", "ሽመና"]) {
    const dimensions = await story.evaluate((el, text) => {
      el.textContent = text.repeat(150);
      return {
        page: document.documentElement.scrollWidth,
        content: el.scrollWidth,
        card: el.parentElement!.clientWidth,
      };
    }, word);
    expect(dimensions.page).toBeLessThanOrEqual(360);
    expect(dimensions.content).toBeLessThanOrEqual(dimensions.card);
  }
});

test("loads the market illustration and opens account navigation without signing in", async ({
  page,
}) => {
  await page.goto("/");
  const hero = page.locator(".home-art img");
  await expect(hero).toHaveAttribute("src", "/demo/market-studio.webp");
  await expect
    .poll(() => hero.evaluate((el) => (el as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  await page.locator("header summary").click();
  await page
    .locator("header")
    .getByRole("link", { name: "Saved crafts" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Saved crafts" }),
  ).toBeVisible();
  await expect(
    page.getByRole("main").getByRole("link", { name: "Sign in" }),
  ).toHaveAttribute("href", "/account?next=/saved");
});
