import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type jsQR from "jsqr";
import { hangTagSvg } from "../src/lib/print/hang-tag";

test("prints a single physical tag whose raster QR opens the complete passport URL", async ({
  page,
}) => {
  const address = "11111111111111111111111111111111";
  const url = "https://example.test/p/" + address;
  const svg = await hangTagSvg({
    locale: "am",
    address,
    url,
    seed: "ab46",
    title: "ሙከራ",
    sample: true,
  });
  const css = await readFile(
    join(process.cwd(), "src/app/coop/items/[id]/tag/tag.css"),
    "utf8",
  );
  // Isolate the synthetic address from the registry and the live Devnet store.
  await page.setContent(
    `<style>${css}</style><header>Fixture</header><main><h1>Preview</h1><div class="hang-tag-paper"><img alt="Fixture hang tag" src="data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}"></div></main>`,
  );
  await page.addScriptTag({ path: require.resolve("jsqr") });
  const decoded = await page.locator("img").evaluate(async (img) => {
    if (!(img instanceof HTMLImageElement)) throw new Error("Expected the tag image.");
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 1080;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, 600, 1080);
    const decoder = (window as Window & { jsQR?: typeof jsQR }).jsQR;
    if (!decoder) throw new Error("QR decoder did not load.");
    return decoder(ctx.getImageData(0, 0, 600, 1080).data, 600, 1080)?.data;
  });
  expect(decoded).toBe(url);
  const pdf = await page.pdf({
    preferCSSPageSize: true,
    printBackground: true,
  });
  const boxes = [
    ...pdf
      .toString("latin1")
      .matchAll(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)\]/g),
  ];
  expect(boxes).toHaveLength(1);
  expect(Math.abs((Number(boxes[0]![1]) * 25.4) / 72 - 50)).toBeLessThan(0.5);
  expect(Math.abs((Number(boxes[0]![2]) * 25.4) / 72 - 90)).toBeLessThan(0.5);
});
