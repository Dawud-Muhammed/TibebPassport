import { expect, test } from "@playwright/test";

test("offers distinct registration and sign-in forms and keeps the visitor’s destination", async ({
  page,
}) => {
  await page.goto("/apply");
  const main = page.getByRole("main");
  await main.getByRole("link", { name: "Create account" }).click();
  await expect(
    main.getByRole("heading", { name: "Create account", exact: true }),
  ).toBeVisible();
  await expect(main.getByLabel("Your name")).toBeVisible();
  await expect(main.getByLabel("Phone number or email")).toBeVisible();
  await main.getByRole("link", { name: "Sign in", exact: true }).click();
  await expect(
    main.getByRole("heading", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(main.getByLabel("Your name")).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get("next")).toBe("/apply");
  const send = main.getByRole("button", { name: "Send sign-in code" });
  await expect(send).toBeVisible();
  if (await send.isDisabled()) {
    await expect(main.getByRole("status")).toHaveText(/can’t send codes/);
    await main.getByRole("link", { name: "Browse crafts" }).click();
    await expect(page).toHaveURL(/\/shop$/);
  }
});
