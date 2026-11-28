import { expect, type Page } from "@playwright/test";

export async function fillWizard(page: Page, upload = false) {
  await page.goto("/coop/items/new");
  await page.getByLabel("First name", { exact: true }).fill("Liya");
  await page.getByLabel("Years of practice").fill("8");
  await page.getByLabel("Region", { exact: true }).fill("Addis Ababa");
  await page.getByRole("checkbox", { name: /maker agreed/i }).check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByLabel("Name of the craft", { exact: true })
    .fill("QA cotton netela");
  const category = page.getByLabel("Type of craft", { exact: true });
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
  await page.getByLabel("Price in birr").fill("600");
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
  await page
    .getByRole("checkbox", {
      name: /I confirm this on behalf of our cooperative/i,
    })
    .check();
}

export async function recordCraft(page: Page) {
  await page.getByRole("button", { name: /Create passport/i }).click();
  await Promise.race([
    page.waitForURL(/\/coop\/items\/craft-[\w-]+$/, { timeout: 85000 }),
    page
      .locator("main .registration-error")
      .waitFor({ timeout: 85000 })
      .then(async () => {
        throw new Error(
          "Registration did not confirm: " +
            (await page.locator("main .registration-error").innerText()),
        );
      }),
  ]);
}
