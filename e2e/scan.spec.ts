import { expect, test } from "@playwright/test";
import QRCode from "qrcode";

const address = "1".repeat(32);

test("opens a pasted passport link at 360px and keeps other sites on the scanner", async ({
  page,
  context,
  baseURL,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/scan");
  const field = page.getByLabel("Passport link or address");
  await field.fill(`https://foreign.example/p/${address}`);
  await page.getByRole("button", { name: "Open passport" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Use a Tibeb passport link",
  );
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await field.fill("");
  await page.evaluate(
    (link) => navigator.clipboard.writeText(link),
    `${baseURL}/p/${address}`,
  );
  await field.press("Control+v");
  await expect(field).toHaveValue(`${baseURL}/p/${address}`);
  await page.getByRole("button", { name: "Open passport" }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${address}$`), {
    timeout: 30000,
  });
  await expect(page.getByRole("heading", { name: "Maker’s story unavailable" })).toBeVisible();
});

test("keeps manual entry available after camera permission is denied", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: () =>
          Promise.reject(new DOMException("", "NotAllowedError")),
      },
    });
  });
  await page.goto("/scan");
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Camera access was denied",
  );
  await expect(page.getByLabel("Passport link or address")).toBeEditable();
});

test("decodes the video stream with the lazy software reader when native detection is unavailable", async ({
  page,
}) => {
  const data = await QRCode.toDataURL(address, { width: 320, margin: 4 });
  await page.addInitScript((source) => {
    Object.defineProperty(window, "BarcodeDetector", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          const image = new Image();
          image.src = source;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = 320;
          canvas.height = 320;
          const context = canvas.getContext("2d");
          if (!context) throw new Error("Missing canvas");
          const stream = canvas.captureStream(8);
          context.drawImage(image, 0, 0);
          const frame = setInterval(() => context.drawImage(image, 0, 0), 120);
          window.addEventListener("pagehide", () => clearInterval(frame), {
            once: true,
          });
          return stream;
        },
      },
    });
  }, data);
  await page.goto("/scan");
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page).toHaveURL(new RegExp(`/p/${address}$`), {
    timeout: 30000,
  });
  await expect(page.getByRole("heading", { name: "Maker’s story unavailable" })).toBeVisible();
});
