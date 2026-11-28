import { expect as defaultExpect, test } from "@playwright/test";

const expect = defaultExpect.configure({ timeout: 20000 });

test("plays the three-chapter film and turns the Rive mark with its next chapter control", async ({
  page,
}) => {
  test.slow();
  const urls: string[] = [];
  const blocked: string[] = [];
  page.on("console", (message) => {
    if (message.text().startsWith("film-policy-blocked "))
      blocked.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.warn(
        "film-policy-blocked " +
          event.effectiveDirective +
          " " +
          event.blockedURI,
      );
    });
  });
  page.on("request", (request) => urls.push(request.url()));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/film");
  const transcript = page.locator(".craft-film-transcript");
  await transcript.locator("summary").click();
  await expect(transcript.getByRole("listitem")).toHaveCount(3);
  expect(urls.some((url) => /\.wasm|\.riv(?:$|\?)/.test(url))).toBe(false);
  await page.getByRole("button", { name: "Play film" }).click();
  const pause = page.getByRole("button", { name: "Pause", exact: true });
  await expect(pause).toBeVisible();
  await expect
    .poll(async () => Number(await page.getByRole("slider").inputValue()))
    .toBeGreaterThan(0);
  await pause.click();
  await page.getByRole("button", { name: "The weave" }).click();
  const next = page.getByRole("button", { name: "Next chapter" });
  const mark = next.locator("canvas");
  await expect(mark).toHaveAttribute("data-loaded", "true", { timeout: 15000 });
  await next.scrollIntoViewIfNeeded();
  const [pixelStates] = await Promise.all([
    mark.evaluate(async (canvas) => {
      const mark = canvas as HTMLCanvasElement;
      const context = mark.getContext("2d")!;
      const frames = new Set<number>();
      for (let index = 0; index < 28; index++) {
        await new Promise((resolve) => setTimeout(resolve, 25));
        const pixels = context.getImageData(0, 0, mark.width, mark.height).data;
        frames.add(
          pixels.reduce(
            (hash, value, i) => (hash + value * (i + 1)) % 2147483647,
            0,
          ),
        );
      }
      return [...frames];
    }),
    next.click(),
  ]);
  expect(pixelStates.filter(Boolean).length).toBeGreaterThan(1);
  await expect(
    page.getByRole("button", { name: "The tag", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await next.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "The passport", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(urls.some((url) => /\.wasm(?:$|\?)/.test(url))).toBe(true);
  expect(
    urls.filter(
      (url) =>
        /^https?:/.test(url) &&
        new URL(url).origin !== new URL(page.url()).origin,
    ),
  ).toEqual([]);
  expect(blocked).toEqual([]);
});

test("opens a still chapter with reduced motion and keeps chapter navigation when the illustration fails", async ({
  page,
}) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/woven-mark.riv", (route) => route.abort());
  await page.goto("/film");
  await page.getByRole("button", { name: "Play film" }).click();
  await expect(
    page.getByRole("button", { name: "Play", exact: true }),
  ).toBeVisible();
  const next = page.getByRole("button", { name: "Next chapter" });
  await next.click();
  await expect(page.getByRole("slider")).toHaveValue("96");
  await expect(
    page.getByRole("button", { name: "The tag", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(next.locator("canvas")).toHaveAttribute("data-loaded", "false");
});
