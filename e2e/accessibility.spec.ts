import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const missing = "11111111111111111111111111111111";
const item = process.env.TIBEB_QA_ITEM_ID ?? "entoto-cotton-netela";
const recorded = process.env.PASSPORT_BUDGET_ADDRESS;
const receipt = process.env.TIBEB_QA_RECEIPT_SIGNATURE;
const buyer = process.env.TIBEB_QA_BUYER_ADDRESS;
const fault = process.env.TIBEB_QA_ERROR_PATH;

const routes = [
  "/",
  "/how-it-works",
  "/about",
  "/demo",
  "/film",
  "/scan",
  "/shop",
  "/stories",
  "/cart",
  "/orders",
  "/messages",
  "/saved",
  "/account",
  "/account/register",
  "/account/login",
  "/admin",
  "/admin/login",
  "/apply",
  "/privacy",
  "/makers/alem",
  "/cooperatives/entoto-weavers",
  "/report/" + missing,
  "/verify/" + missing,
  "/shop/" + item,
  "/p/" + missing,
  "/p/invalid",
  "/me",
  "/me?wallet=invalid",
  "/receipt/invalid",
  "/coop",
  "/coop/items",
  "/coop/items/new",
  "/coop/items/" + item,
  "/coop/items/" + item + "/tag",
  "/missing-tibeb-page",
  ...(recorded ? ["/p/" + recorded] : []),
  ...(receipt ? ["/receipt/" + receipt] : []),
  ...(buyer ? ["/me?wallet=" + buyer] : []),
  ...(fault ? [fault] : []),
];

async function audit(page: Page, path: string, mobile: boolean) {
  await expect(page.locator("main h1").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  const results = await new AxeBuilder({ page })
    .withTags([
      "wcag2a",
      "wcag2aa",
      "wcag21a",
      "wcag21aa",
      "wcag22aa",
      "best-practice",
    ])
    .analyze();
  const violations = results.violations.map(({ id, nodes }) => ({
    id,
    targets: nodes.map((node) => node.target),
  }));
  expect.soft(violations, path + " accessibility").toEqual([]);
  if (!mobile) return;
  const layout = await page.evaluate(() => {
    const tooSmall: string[] = [];
    const controls = document.querySelectorAll<HTMLElement>(
      "a[href],button,input:not([type='hidden']),select,textarea,summary",
    );
    for (const control of controls) {
      if (
        control.matches(":disabled") ||
        getComputedStyle(control).visibility !== "visible"
      )
        continue;
      const area = control.getBoundingClientRect();
      if (!area.height || !area.width || area.bottom <= 0 || area.right <= 0)
        continue;
      // The label of a checkbox or radio is part of the same clickable target.
      const label = control.matches(
        "input[type='checkbox'],input[type='radio']",
      )
        ? control.closest("label")
        : null;
      const hit = label?.getBoundingClientRect() ?? area;
      if (hit.width < 47.99 || hit.height < 47.99) {
        const name =
          control.getAttribute("aria-label") ??
          control.textContent?.trim() ??
          control.id;
        tooSmall.push(
          control.tagName +
            " " +
            name.slice(0, 45) +
            " " +
            Math.round(hit.width) +
            "×" +
            Math.round(hit.height),
        );
      }
    }
    const reducedMotion = document.getAnimations().every((animation) => {
      const timing = animation.effect?.getTiming();
      return typeof timing?.duration !== "number" || timing.duration <= 1;
    });
    return {
      reducedMotion,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      tooSmall,
    };
  });
  expect
    .soft(layout.reducedMotion, path + " respects reduced motion")
    .toBe(true);
  expect.soft(layout.overflow, path + " horizontal overflow").toBe(false);
  expect.soft(layout.tooSmall, path + " touch targets").toEqual([]);
}

test("every screen has accessible controls, landmarks and responsive tap targets", async ({
  page,
  context,
  baseURL,
}, info) => {
  test.setTimeout(260_000);
  const mobile = info.project.name === "pixel";
  if (mobile) await page.setViewportSize({ width: 360, height: 800 });
  const locale = mobile ? "am" : "en";
  await context.addCookies([
    { name: "tibeb-locale", value: locale, url: baseURL! },
  ]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of new Set(routes))
    await test.step(path, async () => {
      const response = await page.goto(path, { waitUntil: "load" });
      expect(response, path).toBeTruthy();
      if (path === "/missing-tibeb-page") expect(response!.status()).toBe(404);
      else if (path !== fault && !path.endsWith("/tag"))
        expect(response!.status(), path).toBeLessThan(400);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      if (path === fault)
        await expect(page.locator(".failure-panel")).toBeVisible();
      if (recorded && path === "/p/" + recorded)
        await expect(page.locator(".passport-image")).toBeVisible();
      if (receipt && path === "/receipt/" + receipt)
        await expect(page.locator(".receipt-split")).toBeVisible();
      if (process.env.TIBEB_QA_ITEM_ID && path.endsWith("/tag"))
        await expect(page.locator(".hang-tag-paper img")).toBeVisible();
      await audit(page, path, mobile);
      if (path === "/p/" + missing) {
        if (locale === "am") {
          const stamp = page.locator(".tp-stamp:lang(am)");
          await expect(stamp).toBeVisible();
          const lineHeight = await stamp.evaluate((element) => {
            const style = getComputedStyle(element);
            return parseFloat(style.lineHeight) / parseFloat(style.fontSize);
          });
          expect(Number(lineHeight.toFixed(2))).toBeGreaterThanOrEqual(1.7);
        }
        const trigger = page
          .locator('main button[aria-haspopup="dialog"]')
          .first();
        await trigger.focus();
        await page.keyboard.press("Enter");
        const drawer = page.getByRole("dialog");
        await expect(drawer).toBeVisible();
        await expect(drawer.getByRole("button").first()).toBeFocused();
        await audit(page, path + " (proof drawer)", mobile);
        await page.keyboard.press("Escape");
        await expect(drawer).toHaveCount(0);
        await expect(trigger).toBeFocused();
      }
    });
});
