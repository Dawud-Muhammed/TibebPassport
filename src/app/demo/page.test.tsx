// @vitest-environment jsdom
import { render, screen, cleanup, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import bs58 from "bs58";
import { translator, type Locale } from "@/lib/i18n";
import DemoPage from "./page";
import { sampleItemId } from "../../../seed/demo";

const state = vi.hoisted(() => ({
  get: vi.fn<(table: string, id: string) => Promise<unknown>>(),
  wallet: vi.fn<() => string>(),
  driver: "json",
  locale: "en" as Locale,
}));
vi.mock("@/lib/store", () => ({
  getStore: () => ({ get: state.get }),
  getStoreDriver: () => state.driver,
}));
vi.mock("@/lib/i18n/server", () => ({ getT: () => translator(state.locale) }));
vi.mock("@/lib/solana/keys", () => ({ walletAddress: () => state.wallet() }));

const sample = bs58.encode(new Uint8Array(32).fill(7));
const forged = bs58.encode(new Uint8Array(32).fill(9));
const buyer = bs58.encode(new Uint8Array(32).fill(4));

function fixtures(recorded: boolean, origin = "https://tibeb.example") {
  state.get.mockImplementation(async (table, id) => {
    const address = id === sampleItemId ? sample : forged;
    return table === "items"
      ? {
          id,
          sampleData: true,
          listed: id === sampleItemId,
          ...(recorded && { assetAddress: address }),
        }
      : {
          external_url: origin + "/p/" + address,
          tibeb: { sampleData: true, craft: { id } },
        };
  });
}
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tibeb.example");
  state.get.mockReset();
  state.wallet.mockReset().mockReturnValue(buyer);
  state.locale = "en";
  state.driver = "json";
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

it("links the three buying steps and optional activities to the right records and uses the gated registration page", async () => {
  fixtures(true);
  render(await DemoPage());
  const list = screen.getByRole("list");
  expect(within(list).getAllByRole("listitem")).toHaveLength(3);
  const links = within(list)
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));
  expect(links).toEqual([
    "/p/" + sample,
    "/shop/" + sampleItemId + "?mode=demo",
    "/me?wallet=" + buyer,
  ]);
  expect(
    screen
      .getByRole("link", { name: "See the lookalike passport" })
      .getAttribute("href"),
  ).toBe("/p/" + forged);
  expect(
    screen.getByRole("link", { name: "Scan a tag" }).getAttribute("href"),
  ).toBe("/scan");
  expect(
    screen.getByRole("link", { name: "Register a craft" }).getAttribute("href"),
  ).toBe("/coop/items/new");
});

it("links staged stories to their own page and accurately marks pending registrations and checkout", async () => {
  fixtures(false);
  render(await DemoPage());
  expect(
    screen.getByText(/registration has not been confirmed/i),
  ).toBeDefined();
  expect(
    screen.getByText(/second example is waiting for registration/i),
  ).toBeDefined();
  expect(
    screen
      .getByRole("link", { name: "See the lookalike passport" })
      .getAttribute("href"),
  ).toBe("/p/" + forged);
  expect(
    screen.getByRole("link", { name: "View scarf in shop" }),
  ).toBeDefined();
});

it("keeps the guide actionable for a different origin, missing keys or an unreachable store", async () => {
  fixtures(true, "https://old-origin.example");
  state.wallet.mockImplementation(() => {
    throw new Error("unavailable");
  });
  render(await DemoPage());
  expect(
    screen.queryByRole("link", { name: "Open the scarf passport" }),
  ).toBeNull();
  expect(
    screen.queryByRole("link", { name: "See the lookalike passport" }),
  ).toBeNull();
  expect(
    screen.getByRole("link", { name: "My Passports" }).getAttribute("href"),
  ).toBe("/me");
  cleanup();
  state.get.mockRejectedValue(new Error("store unavailable"));
  state.locale = "am";
  render(await DemoPage());
  expect(
    screen.getByRole("link", { name: "የናሙናውን ታሪክ አንብብ" }).getAttribute("href"),
  ).toBe("/shop/" + sampleItemId);
});

it("shows the read-only deployment's working alternative before someone starts a registration", async () => {
  state.driver = "snapshot";
  state.get.mockResolvedValue(null);
  render(await DemoPage());
  expect(screen.getByText(/new registrations are closed here/i)).toBeDefined();
  expect(
    screen
      .getByRole("link", { name: "Explore the sample scarf" })
      .getAttribute("href"),
  ).toBe("/shop/" + sampleItemId);
  expect(screen.queryByRole("link", { name: "Register a craft" })).toBeNull();
  cleanup();
  fixtures(true);
  render(await DemoPage());
  expect(screen.getByText(/new registrations are closed here/i)).toBeDefined();
  expect(
    screen
      .getByRole("link", { name: "Explore the sample scarf" })
      .getAttribute("href"),
  ).toBe("/p/" + sample);
});
