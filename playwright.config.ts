import { defineConfig, devices } from "@playwright/test";

const remoteURL = process.env.PLAYWRIGHT_BASE_URL;
const localURL = "http://127.0.0.1:3100";

export default defineConfig({
  testDir: "./e2e",
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: remoteURL || localURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH },
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "pixel", use: { ...devices["Pixel 7"] } },
  ],
  webServer: remoteURL ? undefined : {
    command: "pnpm start --hostname 127.0.0.1 --port 3100",
    url: localURL,
    env: { NEXT_PUBLIC_APP_URL: localURL, SOLANA_CLUSTER: "devnet" },
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
