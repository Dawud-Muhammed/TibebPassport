// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { sampleCooperative, sampleItem } from "../../../../seed/demo";
import { rememberPurchase } from "@/components/purchase-request";
import { checkIds } from "@/lib/domain/schemas";
import type { VerificationReport } from "@/lib/domain/types";
import { verifyPassport } from "@/lib/solana/verify";
import { PurchaseStatus } from "./purchase-status";

vi.mock("@/lib/solana/verify", () => ({ verifyPassport: vi.fn() }));
afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

const asset = "So11111111111111111111111111111111111111112";
const collection = "Stake11111111111111111111111111111111111111";
const cooperative = sampleCooperative("11111111111111111111111111111111");
const item = {
  ...sampleItem,
  listed: true,
  assetAddress: asset,
  collectionAddress: collection,
};
const verified: VerificationReport = {
  verdict: "verified",
  address: asset,
  owner: cooperative.wallet,
  checks: checkIds.map((id) => ({
    id,
    status: "pass",
    explanation: { en: "Passed" },
  })),
  checkedAt: "2026-11-27T00:00:00.000Z",
  proof: { collectionAddress: collection, issuerWallet: cooperative.wallet },
};

async function panel(listed = true) {
  render(
    await PurchaseStatus({
      item: { ...item, listed },
      cooperative,
      address: asset,
      locale: "en",
    }),
  );
}

it("shows the purchase action and links to the verified passport held by its issuer", async () => {
  vi.mocked(verifyPassport).mockResolvedValueOnce(verified);
  await panel();
  expect(verifyPassport).toHaveBeenCalledWith(asset);
  expect(screen.getByRole("button", { name: "Buy this scarf" })).toBeDefined();
  expect(
    screen
      .getByRole("link", { name: "View full passport" })
      .getAttribute("href"),
  ).toBe("/p/" + asset);
  expect(
    screen.getByText("Vouched for by " + cooperative.name.en),
  ).toBeDefined();
});

it.each([
  ["transferred", { owner: asset }, true, "Someone else now holds this passport"],
  ["unlisted", {}, false, "has not listed this scarf"],
  ["unverified", { verdict: "unverified" }, true, "could not be verified"],
  [
    "wrong issuer",
    { proof: { ...verified.proof, issuerWallet: asset } },
    true,
    "could not be verified",
  ],
  [
    "wrong collection",
    { proof: { ...verified.proof, collectionAddress: asset } },
    true,
    "could not be verified",
  ],
  [
    "offline",
    { verdict: "unavailable", owner: null },
    true,
    "can’t check this passport",
  ],
] as const)(
  "hides checkout when %s",
  async (_case, changes, listed, explanation) => {
    vi.mocked(verifyPassport).mockResolvedValueOnce({
      ...verified,
      ...changes,
    });
    await panel(listed);
    expect(screen.queryByRole("button", { name: "Buy this scarf" })).toBeNull();
    expect(screen.getByText(new RegExp(explanation))).toBeDefined();
  },
);

it("keeps checkout closed when the verification service throws", async () => {
  vi.mocked(verifyPassport).mockRejectedValueOnce(new Error("offline"));
  await panel();
  expect(screen.queryByRole("button", { name: "Buy this scarf" })).toBeNull();
  expect(screen.getByText(/can’t check this passport/)).toBeDefined();
});

it("lets the buyer recheck a pending payment after ownership changes", async () => {
  rememberPurchase(item.id, {
    itemId: item.id,
    buyer: asset,
    signature: "1".repeat(64),
    transaction: "AQID",
  });
  vi.mocked(verifyPassport).mockResolvedValueOnce({
    ...verified,
    owner: asset,
  });
  await panel();
  expect(
    screen.getByRole("button", { name: "Check this payment" }),
  ).toBeDefined();
  expect(screen.queryByRole("button", { name: "Buy this scarf" })).toBeNull();
});
