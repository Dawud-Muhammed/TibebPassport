// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import PurchaseDrawer from "./purchase-drawer";
import { errorCode, purchaseMessage, readPending } from "./purchase-request";
import type { WalletChooserProps } from "./wallet-chooser";

vi.mock("./wallet-standard", () => ({
  default: ({ onConnect, onSession }: WalletChooserProps) => (
    <button
      onClick={() => {
        onConnect(address);
        onSession?.({ address, sign: vi.fn() });
      }}
    >
      Test wallet
    </button>
  ),
}));

const itemId = "demo-scarf";
const address = "1".repeat(32);
const signature = "1".repeat(64);
const signedPayment = {
  itemId,
  buyer: address,
  signature,
  transaction: "AQID",
};
const price = {
  priceEtb: 300,
  priceLamports: 1_000_000_000,
  commissionLamports: 50_000_000,
};
const prepared = { ...price, ...signedPayment, mode: "demo" };
const receipt = {
  ...price,
  itemId,
  signature,
  buyer: address,
  assetAddress: address,
  cooperativeWallet: address,
  treasuryWallet: address,
  soldAt: "2026-11-28T00:00:00.000Z",
};
const props = {
  itemId,
  priceEtb: 300,
  rate: 300,
  bps: 500,
  locale: "en",
} as const;
function demoPurchase() {
  render(<PurchaseDrawer {...props} />);
  fireEvent.click(
    screen.getByRole("button", { name: "Use the shared practice wallet" }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm purchase" }));
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

it("confirms the exact displayed terms and only announces delivery after the confirmed receipt", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json(prepared))
    .mockResolvedValueOnce(Response.json({ receipt, stored: false }));
  vi.stubGlobal("fetch", fetcher);
  demoPurchase();
  expect(
    await screen.findByRole("heading", { name: "Your digital passport" }),
  ).toBeDefined();
  expect(
    screen.getByRole("link", { name: "View receipt" }).getAttribute("href"),
  ).toBe("/receipt/" + signature);
  expect(
    screen.getByRole("link", { name: "My Passports" }).getAttribute("href"),
  ).toBe("/me?wallet=" + address);
  expect(
    fetcher.mock.calls.map(([, init]) => JSON.parse(init.body as string)),
  ).toEqual([{ itemId, mode: "demo" }, signedPayment]);
  expect(readPending(itemId)).toBeNull();
});

it("recovers a lost response using the same signed transaction after reopening", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json(prepared))
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValueOnce(Response.json({ receipt, stored: true }));
  vi.stubGlobal("fetch", fetcher);
  demoPurchase();
  expect(
    await screen.findByRole("button", { name: "Check this payment" }),
  ).toBeDefined();
  expect(readPending(itemId)).toEqual(signedPayment);
  cleanup();
  render(<PurchaseDrawer {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Check this payment" }));
  expect(
    await screen.findByRole("heading", { name: "Your digital passport" }),
  ).toBeDefined();
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    "/api/purchase/prepare",
    "/api/purchase/confirm",
    "/api/purchase/confirm",
  ]);
  expect(fetcher.mock.calls[2]![1].body).toBe(fetcher.mock.calls[1]![1].body);
});

it("recovers from a brief payment service outage without asking the buyer to pay again", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json(prepared))
    .mockResolvedValueOnce(
      Response.json({ error: { code: "RPC_UNAVAILABLE" } }, { status: 503 }),
    )
    .mockResolvedValueOnce(Response.json({ receipt, stored: true }));
  vi.stubGlobal("fetch", fetcher);
  demoPurchase();
  expect(
    await screen.findByRole(
      "heading",
      { name: "Your digital passport" },
      { timeout: 3500 },
    ),
  ).toBeDefined();
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
    "/api/purchase/prepare",
    "/api/purchase/confirm",
    "/api/purchase/confirm",
  ]);
  expect(JSON.parse(fetcher.mock.calls[2]![1].body as string)).toEqual(
    signedPayment,
  );
  expect(fetcher.mock.calls[2]![1].body).toBe(fetcher.mock.calls[1]![1].body);
  expect(readPending(itemId)).toBeNull();
});

it("explains when the shared wallet is empty and keeps delivery unconfirmed", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(prepared))
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "INSUFFICIENT_FUNDS" } },
          { status: 402 },
        ),
      ),
  );
  demoPurchase();
  expect(
    await screen.findByText(/shared wallet has run out of test money/),
  ).toBeDefined();
  expect(
    screen.queryByRole("link", { name: "Get free test money" }),
  ).toBeNull();
  expect(
    screen.queryByRole("heading", { name: "Your digital passport" }),
  ).toBeNull();
  expect(readPending(itemId)).toBeNull();
});

it("links a personal wallet short of funds to free test money for that address", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json(
          { error: { code: "INSUFFICIENT_FUNDS" } },
          { status: 402 },
        ),
      ),
  );
  render(<PurchaseDrawer {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Connect my wallet" }));
  fireEvent.click(await screen.findByRole("button", { name: "Test wallet" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm purchase" }));
  const link = await screen.findByRole("link", { name: "Get free test money" });
  expect(link.getAttribute("href")).toBe(
    "https://faucet.solana.com/?cluster=devnet&walletAddress=" + address,
  );
  expect(
    screen.queryByRole("heading", { name: "Your digital passport" }),
  ).toBeNull();
});

it("stops before signing or submission if the server price changed", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ...prepared, priceEtb: 500 }));
  vi.stubGlobal("fetch", fetcher);
  demoPurchase();
  expect(
    await screen.findByRole("link", { name: "Review item" }),
  ).toBeDefined();
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it("explains rejection, a wrong network, an unavailable RPC and a competing sale", () => {
  expect(errorCode(new Error("User rejected the request."))).toBe("REJECTED");
  expect(purchaseMessage("WRONG_NETWORK", "en")).toMatch(/Devnet/);
  expect(purchaseMessage("RPC_UNAVAILABLE", "en")).toMatch(/connection/);
  expect(purchaseMessage("ALREADY_SOLD", "en")).toMatch(/shop/);
  expect(purchaseMessage("REJECTED", "am")).toMatch(/[ሀ-፿]/u);
});
