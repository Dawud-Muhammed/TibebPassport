import { expect, test } from "@playwright/test";

test.describe.configure({ timeout: 60000 });

test.use({
  launchOptions: {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: [
      "--use-gl=angle",
      "--use-angle=swiftshader",
      "--enable-unsafe-swiftshader",
    ],
  },
});

test("keeps the still image before activation and when the 3D view is unavailable", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      ...args: Parameters<typeof getContext>
    ) {
      if (args[0] === "webgl2") return null;
      return Reflect.apply(getContext, this, args);
    } as typeof getContext;
  });
  await page.goto("/#pottery");
  const object = page.locator("#pottery");
  const toggle = object.getByRole("button", { name: "Turn the pot in 3D" });
  await expect(object.getByRole("img")).toBeVisible();
  await expect(object.locator("canvas")).toHaveCount(0);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(object.getByRole("status")).toContainText(
    "interactive view could not open",
    { timeout: 25000 },
  );
  await expect(object.getByRole("img")).toBeVisible();
  await expect(object.locator("canvas")).toHaveCount(0);
  await expect(toggle).toBeEnabled();
});

test("turns the pottery model from the keyboard and restores the still image", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#pottery");
  const object = page.locator("#pottery");
  await object.getByRole("button", { name: "Turn the pot in 3D" }).click();
  const turn = object.getByRole("button", { name: "Turn right" });
  await expect(turn).toBeVisible({ timeout: 25000 });
  const stage = object.locator(".exhibit-viewport");
  await turn.focus();
  const before = await stage.screenshot();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(async () => (await stage.screenshot()).equals(before))
    .toBe(false);
  await object.getByRole("button", { name: "Show still image" }).click();
  await expect(object.getByRole("img")).toBeVisible();
  await expect(object.locator("canvas")).toHaveCount(0);
});
