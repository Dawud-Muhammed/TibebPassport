// @vitest-environment jsdom
import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { sampleMaker } from "../../../../../seed/demo";
import { draftStorage } from "./model";
import { Wizard } from "./wizard";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("restores the saved step on reload and requires renewed consent after a maker change", () => {
  const mount = () => render(<Wizard makers={[]} fallback={sampleMaker} />);
  const first = mount();
  fireEvent.change(screen.getByLabelText("Maker", { selector: "select" }), {
    target: { value: "sample" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByRole("alert").textContent).toContain(
    "Confirm the maker’s consent",
  );
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.click(screen.getByRole("button", { name: "Continue" }));
  expect(screen.getByLabelText("Name of the craft")).toBeTruthy();
  const saved = JSON.parse(localStorage.getItem(draftStorage) ?? "{}") as {
    step: number;
  };
  expect(saved.step).toBe(1);
  first.unmount();
  mount();
  expect(screen.getByLabelText("Name of the craft")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Back" }));
  fireEvent.change(screen.getByLabelText("Maker", { selector: "select" }), {
    target: { value: "new" },
  });
  expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
    false,
  );
});
