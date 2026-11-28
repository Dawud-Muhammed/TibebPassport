import { expect, test } from "@playwright/test";

const asset = process.env.TIBEB_QA_VERIFIED_ADDRESS;
const lookalike = process.env.TIBEB_QA_FORGED_ADDRESS;
const missing = "11111111111111111111111111111111";

test("keeps a scanned address through a browser disconnection and reopens it after reconnecting", async ({
  page,
  context,
}) => {
  await page.goto("/scan");
  const input = page.getByLabel("Passport link or address");
  await input.fill(missing);
  await context.setOffline(true);
  try {
    await page.getByRole("button", { name: "Open passport" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText(
      "You’re offline",
    );
    await expect(input).toHaveValue(missing);
    await expect(page).toHaveURL(/\/scan$/);
  } finally {
    await context.setOffline(false);
  }
  await page.getByRole("button", { name: "Open passport" }).click();
  await expect(page).toHaveURL(new RegExp("/p/" + missing + "$"));
});

test("retains a language selected in the interface across navigation and reload", async ({
  page,
}) => {
  await page.goto("/scan");
  await page.getByRole("button", { name: "አማ · አማርኛ" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "am");
  await page.goto("/shop");
  await expect(page.locator("html")).toHaveAttribute("lang", "am");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "አማ · አማርኛ", pressed: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "EN · English" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

test("distinguishes a valid cooperative passport from its signed unregistered lookalike", async ({
  page,
  request,
  baseURL,
}) => {
  test.skip(
    !asset || !lookalike,
    "Requires genuine and lookalike addresses from a provisioned run.",
  );
  for (const [address, verified] of [
    [asset!, true],
    [lookalike!, false],
  ] as const) {
    const response = await request.get("/api/passport/" + address);
    expect(response.ok()).toBe(true);
    const report = await response.json();
    expect(report).toMatchObject({
      address,
      verdict: verified ? "verified" : "unverified",
    });
    expect(new URL(report.proof.metadataUri).origin).toBe(
      new URL(process.env.TIBEB_QA_CANONICAL_URL ?? baseURL!).origin,
    );
    expect(report.checks).toEqual(
      expect.arrayContaining([
        {
          id: "asset_on_chain",
          status: "pass",
          explanation: expect.any(Object),
        },
        {
          id: "issuer_verified",
          status: verified ? "pass" : "fail",
          explanation: expect.any(Object),
        },
        {
          id: "story_untampered",
          status: "pass",
          explanation: expect.any(Object),
        },
        {
          id: "vouch_signature",
          status: "pass",
          explanation: expect.any(Object),
        },
      ]),
    );
    await page.goto("/p/" + address);
    await expect(page.locator(".passport-verdict")).toContainText(
      verified ? "Vouched for by" : "Unverified",
    );
  }
});

test("measures cold navigation with the Chromium Slow 4G preset", async ({
  page,
  context,
}, info) => {
  test.skip(
    process.env.RUN_NETWORK_QA !== "1",
    "Measured separately from the full-speed acceptance suite.",
  );
  test.setTimeout(150_000);
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 562.5,
    downloadThroughput: 180_000,
    uploadThroughput: 84_375,
    connectionType: "cellular4g",
  });
  await page.addInitScript(() => {
    const frame = window as Window & { tibebLcp?: number };
    new PerformanceObserver((list) => {
      const last = list.getEntries().at(-1);
      if (last) frame.tibebLcp = last.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  let bytes = 0;
  cdp.on("Network.loadingFinished", (entry) => {
    bytes += entry.encodedDataLength;
  });
  const metrics = [];
  for (const path of ["/", "/shop", "/p/" + (asset ?? missing)]) {
    bytes = 0;
    await page.goto(path, { waitUntil: "networkidle", timeout: 40_000 });
    await expect(page.locator("main h1")).toBeVisible();
    const times = await page.evaluate(() => {
      const navigation = performance.getEntriesByType(
        "navigation",
      )[0] as PerformanceNavigationTiming;
      return {
        loadMs: Math.round(navigation.loadEventEnd),
        lcpMs: Math.round(
          (window as Window & { tibebLcp?: number }).tibebLcp ?? 0,
        ),
      };
    });
    expect(times.lcpMs).toBeGreaterThan(0);
    expect(bytes).toBeGreaterThan(0);
    metrics.push({ path, ...times, transferBytes: bytes });
  }
  await info.attach("slow-4g", {
    body: JSON.stringify(metrics),
    contentType: "application/json",
  });
  console.log("Slow 4G", info.project.name, JSON.stringify(metrics));
});

test("rechecks one pending signature across a reload without preparing a repeat payment", async ({
  page,
}) => {
  const itemId = process.env.TIBEB_QA_PURCHASE_ITEM;
  test.skip(
    !itemId,
    "Requires a registered item for the isolated recovery case.",
  );
  const signature = "1".repeat(64);
  const pending = { itemId: itemId!, buyer: missing, signature };
  await page.addInitScript((row) => {
    if (!sessionStorage.getItem("tibeb.qa.initialized")) {
      sessionStorage.setItem(
        "tibeb.pending." + row.itemId,
        JSON.stringify(row),
      );
      sessionStorage.setItem("tibeb.qa.initialized", "1");
    }
  }, pending);
  let preparations = 0;
  await page.route("**/api/purchase/prepare", (route) => {
    preparations++;
    return route.abort();
  });
  const confirmations: unknown[] = [];
  await page.route("**/api/purchase/confirm", (route) => {
    confirmations.push(route.request().postDataJSON());
    if (confirmations.length <= 2)
      return route.fulfill({
        status: 409,
        json: { error: { code: "CONFIRMATION_PENDING" } },
      });
    return route.fulfill({
      json: {
        stored: false,
        receipt: {
          ...pending,
          assetAddress: missing,
          cooperativeWallet: missing,
          treasuryWallet: missing,
          priceLamports: 100,
          commissionLamports: 5,
          priceEtb: 1,
          soldAt: "2026-11-28T00:00:00Z",
        },
      },
    });
  });
  await page.goto("/shop/" + itemId);
  const open = page.getByRole("button", { name: "Check this payment" });
  await open.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Check this payment" })
    .click();
  await expect(page.getByText(/still confirming this purchase/)).toBeVisible();
  await page.reload();
  await open.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Check this payment" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your digital passport" }),
  ).toBeVisible();
  expect(confirmations).toEqual([pending, pending, pending]);
  expect(preparations).toBe(0);
});
