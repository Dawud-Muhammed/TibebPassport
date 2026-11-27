// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AddressChip, CopyField } from "./controls";
import { Input, Stamp, Stepper } from "./ui";

afterEach(cleanup);

it("copies the original value and announces success in Amharic", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText },
    configurable: true,
  });
  render(<CopyField value="sample-value" locale="am" />);
  fireEvent.click(screen.getByRole("button", { name: "ቅዳ" }));
  expect(await screen.findByText("ተቀድቷል")).toBeDefined();
  expect(writeText).toHaveBeenCalledWith("sample-value");
});

it("displays a short address, links to Devnet and exposes the full value when copy fails", async () => {
  const address = "11111111111111111111111111111111";
  Object.defineProperty(navigator, "clipboard", {
    value: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
    configurable: true,
  });
  render(<AddressChip address={address} />);
  expect(screen.getByText("111111…11111")).toBeDefined();
  expect(screen.getByRole("link").getAttribute("href")).toBe(
    `https://explorer.solana.com/address/${address}?cluster=devnet`,
  );
  fireEvent.click(screen.getByRole("button", { name: "Copy" }));
  expect(await screen.findByText("Select the text to copy it.")).toBeDefined();
  expect(screen.getByText(address)).toBeDefined();
});

it("labels each stamp independently of color", () => {
  const { rerender } = render(<Stamp variant="verified" />);
  expect(screen.getByRole("img", { name: "Verified" })).toBeDefined();
  rerender(<Stamp variant="failed" locale="am" />);
  expect(screen.getByRole("img", { name: "አልተረጋገጠም" })).toBeDefined();
});

it("links field hints and errors, and identifies the active step", () => {
  render(
    <>
      <Input id="maker" label="Maker" hint="First name" error="Required" />
      <Stepper steps={["Maker", "Item"]} current={1} />
    </>,
  );
  expect(screen.getByLabelText("Maker").getAttribute("aria-describedby")).toBe(
    "maker-hint maker-error",
  );
  expect(screen.getByText("Item").getAttribute("aria-current")).toBe("step");
});
