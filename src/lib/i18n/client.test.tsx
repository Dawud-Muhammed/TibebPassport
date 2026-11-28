// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageToggle, LocaleProvider } from "./client";
import { localeCookie } from ".";

const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

afterEach(() => {
  cleanup();
  document.cookie = `${localeCookie}=; Max-Age=0; Path=/`;
  refresh.mockReset();
});

it("persists the new language and requests a fresh server render", () => {
  render(<LocaleProvider locale="en"><LanguageToggle /></LocaleProvider>);
  expect(screen.getByRole("button", { name: "EN · English", pressed: true })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "አማ · አማርኛ", pressed: false }));
  expect(document.cookie).toContain("tibeb-locale=am");
  expect(refresh).toHaveBeenCalledOnce();
});

it("shows the saved Amharic preference and keeps the active choice stable", () => {
  render(<LocaleProvider locale="am"><LanguageToggle /></LocaleProvider>);
  fireEvent.click(screen.getByRole("button", { name: "አማ · አማርኛ", pressed: true }));
  expect(refresh).not.toHaveBeenCalled();
  expect(screen.getByRole("group", { name: "ቋንቋ" })).toBeTruthy();
});
