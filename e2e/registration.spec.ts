import { test, expect, type Page } from "@playwright/test";

async function fillWizard(page: Page, upload = false) {
  await page.goto("/coop/items/new");
  await page.getByLabel("First name", { exact: true }).fill("Liya");
  await page.getByLabel("Years of practice").fill("8");
  await page.getByLabel("Region", { exact: true }).fill("Addis Ababa");
  await page.getByRole("checkbox", { name: /maker agreed/i }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Craft title", { exact: true })
    .fill("QA cotton netela");
  const category = page.getByLabel("Category", { exact: true });
  if (await category.evaluate((field) => field.tagName === "SELECT")) {
    const value = await category
      .locator("option")
      .evaluateAll((options) =>
        options.map((o) => (o as HTMLOptionElement).value).find(Boolean),
      );
    await category.selectOption(value!);
  } else await category.fill("Handwoven scarf");
  await page.getByLabel("Materials", { exact: true }).fill("Cotton");
  await page.getByLabel("Hours to make").fill("12");
  await page.getByLabel("Price in ETB").fill("600");
  if (upload) {
    const image = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 480;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#f4eee2";
      context.fillRect(0, 0, 1600, 480);
      context.fillStyle = "#1e2a55";
      context.fillRect(0, 320, 1600, 35);
      return canvas.toDataURL("image/png").split(",")[1]!;
    });
    await page.locator('input[type="file"]').setInputFiles({
      name: "textile.png",
      mimeType: "image/png",
      buffer: Buffer.from(image, "base64"),
    });
    await expect(page.getByText(/Photo ready/)).toBeVisible();
  } else
    await page
      .getByRole("checkbox", { name: /sample scarf illustration/i })
      .check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("English story", { exact: true })
    .fill(
      "I learned to count the cotton threads alongside my aunt. I worked the indigo border into each end by hand.",
    );
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("checkbox", { name: /I confirm this vouch/i }).check();
}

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
  await fillWizard(page, true);
  const submit = page.getByRole("button", {
    name: /Vouch and record on Solana/i,
  });
  await submit.click();
  await expect.poll(() => ids.length).toBe(1);
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect.poll(() => ids.length).toBe(2);
  expect(ids[1]).toBe(ids[0]);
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
  await page
    .getByRole("button", { name: /Vouch and record on Solana/i })
    .click();
  await Promise.race([
    page.waitForURL(/\/coop\/items\/craft-[\w-]+$/, { timeout: 85000 }),
    page
      .getByRole("alert")
      .first()
      .waitFor({ timeout: 85000 })
      .then(async () => {
        throw new Error(
          "Registration did not confirm: " +
            (await page.getByRole("alert").first().innerText()),
        );
      }),
  ]);
  await expect(page.locator('main a[href^="/p/"]').first()).toBeVisible();
});
