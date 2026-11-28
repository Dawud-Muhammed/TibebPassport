import { test, expect } from "@playwright/test";
import { fillWizard, recordCraft } from "./wizard";

test("keeps a retryable registration draft after an interrupted request", async ({
  page,
}) => {
  const ids: string[] = [];
  let photo = "";
  await page.route("**/api/items", async (route) => {
    const body = route.request().postDataJSON() as {
      requestId: string;
      photo: { data: string };
    };
    photo = body.photo.data;
    ids.push(body.requestId);
    await route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: {
          code: "SERVICE_UNAVAILABLE",
          message: "Try this draft again.",
        },
      }),
    });
  });
  await page.setViewportSize({ width: 360, height: 800 });
  await fillWizard(page, true);
  const cover = page.getByRole("img", {
    name: "QA cotton netela",
    exact: true,
  });
  await expect(cover).toBeVisible();
  const reviewedPhoto = await cover.getAttribute("src");
  expect(reviewedPhoto).toMatch(/^data:image\/webp;base64,/);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  const submit = page.getByRole("button", {
    name: /Create passport/i,
  });
  await submit.click();
  await expect.poll(() => ids.length).toBe(1);
  const retry = page.getByRole("button", { name: "Try again", exact: true });
  await expect(retry).toBeEnabled();
  await retry.click();
  await expect.poll(() => ids.length).toBe(2);
  expect(ids[1]).toBe(ids[0]);
  expect(reviewedPhoto).toBe("data:image/webp;base64," + photo);
  const bytes = Buffer.from(photo, "base64");
  expect(bytes.length).toBeLessThanOrEqual(150_000);
  expect(bytes.toString("ascii", 8, 12)).toBe("WEBP");
  const width = await page.evaluate(async (encoded) => {
    const image = new Image();
    image.src = "data:image/webp;base64," + encoded;
    await image.decode();
    return image.naturalWidth;
  }, photo);
  expect(width).toBe(1200);
  expect(ids[0]).toMatch(/^[\da-f-]{36}$/);
});

test("records a craft from an empty form on Devnet", async ({ page }) => {
  test.skip(
    process.env.RUN_DEVNET_TESTS !== "1",
    "Requires funded Devnet wallets and a writable store.",
  );
  test.setTimeout(120_000);
  await fillWizard(page);
  await recordCraft(page);
  await expect(page.locator('main a[href^="/p/"]').first()).toBeVisible();
});
