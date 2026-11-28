import { expect, test } from "@playwright/test";
import { fillWizard, recordCraft } from "./wizard";

test("a visitor can inspect the scarf and open My Passports", async ({
  page,
}) => {
  await page.goto("/shop");
  const card = page
    .locator('main a[href="/shop/entoto-cotton-netela"]')
    .first();
  await card.click();
  await expect(
    page.getByText("Sample data", { exact: true }).first(),
  ).toBeVisible();
  await page.goto("/me");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page
    .getByText("Look up a wallet by its address", { exact: true })
    .click();
  await expect(page.locator("main input")).toBeVisible();
});

test("register, scan, buy and find the passport in the demo buyer wallet", async ({
  page,
  request,
}, info) => {
  test.skip(
    process.env.RUN_DEVNET_TESTS !== "1" || info.project.name !== "pixel",
    "Requires funded Devnet wallets and runs once on mobile.",
  );
  test.setTimeout(230_000);
  // Each run registers a distinct item: repeating the test must never re-sell a scarf.
  await fillWizard(page);
  await recordCraft(page);
  const detailPath = new URL(page.url()).pathname;
  const itemId = detailPath.split("/").at(-1)!;
  const passport = await page
    .locator('main a[href^="/p/"]')
    .first()
    .getAttribute("href");
  expect(passport).toBeTruthy();
  await page.getByRole("button", { name: "List in Tibeb shop" }).click();
  await expect(
    page.getByRole("button", { name: "Remove from Tibeb shop" }),
  ).toBeVisible();
  await page.goto("/scan");
  await page.locator("main input").fill(new URL(passport!, page.url()).href);
  await page.locator("main form button").click();
  await expect(page).toHaveURL(new RegExp(passport! + "$"));
  const api = await request.get(passport!.replace("/p/", "/api/passport/"));
  expect(api.ok()).toBe(true);
  expect(await api.json()).toMatchObject({ verdict: "verified" });
  await page.goto("/shop/" + itemId);
  await page.getByRole("button", { name: /buy this scarf/i }).click();
  await page
    .getByRole("button", { name: "Use the shared practice wallet" })
    .click();
  await page.getByRole("button", { name: "Confirm purchase" }).click();
  await expect(
    page.getByRole("heading", { name: "Your digital passport" }),
  ).toBeVisible({ timeout: 80_000 });
  const receiptLink = page.locator('a[href^="/receipt/"]').first();
  const receipt = await receiptLink.getAttribute("href");
  const holdings = await page
    .locator('main a[href^="/me?"]')
    .first()
    .getAttribute("href");
  expect(holdings).toBeTruthy();
  await receiptLink.click();
  expect(new URL(page.url()).pathname).toBe(receipt);
  await page.goto(holdings!);
  await expect(page.locator(`main a[href="${passport}"]`).first()).toBeVisible({
    timeout: 45_000,
  });
  await page.goto("/shop/" + itemId);
  await expect(
    page.getByRole("button", { name: /buy this scarf/i }),
  ).toHaveCount(0);
});

test("discovers a wallet-standard wallet on demand and opens its Devnet holdings", async ({
  page,
}) => {
  const walletAddress = "11111111111111111111111111111111";
  await page.addInitScript((address) => {
    const account = {
      address,
      publicKey: new Uint8Array(32),
      chains: ["solana:devnet"],
      features: ["solana:signTransaction"],
    };
    const wallet = {
      version: "1.0.0",
      name: "QA Devnet Wallet",
      icon: "data:image/svg+xml;base64,PHN2Zy8+",
      accounts: [account],
      chains: account.chains,
      features: {
        "standard:events": { version: "1.0.0", on: () => () => undefined },
        "standard:connect": {
          version: "1.0.0",
          connect: () => Promise.resolve({ accounts: [account] }),
        },
        "solana:signTransaction": {
          version: "1.0.0",
          supportedTransactionVersions: ["legacy"],
          signTransaction: () =>
            Promise.reject(new Error("This read-only fixture cannot sign")),
        },
      },
    };
    window.addEventListener("wallet-standard:app-ready", (event) => {
      (
        event as CustomEvent<{ register: (value: typeof wallet) => void }>
      ).detail.register(wallet);
    });
  }, walletAddress);
  await page.goto("/me");
  await expect(
    page.getByRole("button", { name: "QA Devnet Wallet" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Connect my wallet" }).click();
  await page.getByRole("button", { name: "QA Devnet Wallet" }).click();
  await expect(page).toHaveURL(
    /\/me\?wallet=11111111111111111111111111111111$/,
  );
  await page
    .getByText("Look up a wallet by its address", { exact: true })
    .click();
  await expect(page.getByLabel("Public wallet address")).toHaveValue(
    walletAddress,
  );
});
