import { expect, test } from "@playwright/test";
import { sampleItemId } from "../seed/demo";

test("opens the public home page", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  expect(response?.headers()["content-security-policy"]).toContain("nonce-");
  const main = page.getByRole("main");
  await expect(main.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(main.getByRole("link", { name: "Scan a tag" })).toHaveAttribute(
    "href",
    "/scan",
  );
  await expect(
    main.getByRole("link", { name: /register a craft for your cooperative/i }),
  ).toHaveAttribute("href", "/coop");
  await main.getByRole("link", { name: "Explore the sample scarf" }).click();
  await expect(page).toHaveURL(new RegExp("/shop/" + sampleItemId + "$"));
  await expect(
    page.getByRole("heading", { name: "The maker’s story" }),
  ).toBeVisible();
});

test("opens a craft collection with motion turned off", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const shelf = page.getByRole("region", { name: "Shop by craft" });
  await expect(
    shelf.getByRole("button", { name: "Previous crafts" }),
  ).toBeDisabled();
  await shelf.getByRole("button", { name: "Next crafts" }).click();
  await expect(
    shelf.getByRole("button", { name: "Previous crafts" }),
  ).toBeEnabled();
  await shelf.getByRole("link", { name: "Woodwork" }).click();
  await expect(page).toHaveURL(/\/shop\?category=wood$/);
  await expect(page.getByRole("combobox", { name: "Category", exact: true })).toHaveValue(
    "wood",
  );
});
