// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import GlobalError from "@/app/global-error";
import PageError from "@/app/error";
import { LocaleProvider } from "@/lib/i18n/client";

afterEach(cleanup);

it("renders a full standalone error document on the server without exposing the thrown message", () => {
  const markup = renderToStaticMarkup(
    <GlobalError
      error={new Error("sensitive diagnostic")}
      retry={() => undefined}
    />,
  );
  expect(markup).toContain('<html lang="en">');
  expect(markup).toContain("This page couldn’t open.");
  expect(markup).toContain('name="robots" content="noindex"');
  expect(markup.match(/<main\b/g)).toHaveLength(1);
  expect(markup).not.toContain("sensitive diagnostic");
});

it("preserves the requested language and lets the buyer retry without submitting another action", () => {
  const retry = vi.fn();
  render(
    <LocaleProvider locale="am">
      <PageError error={new Error("unexpected")} retry={retry} />
    </LocaleProvider>,
  );
  expect(
    screen.getByRole("heading", { name: "ይህን ገጽ መክፈት አልተቻለም።" }),
  ).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "እንደገና ይሞክሩ" }));
  expect(retry).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole("link", { name: "ወደ መነሻ ተመለስ" }).getAttribute("href"),
  ).toBe("/");
  expect(
    screen.getByRole("link", { name: "መለያ ቃኝ" }).getAttribute("href"),
  ).toBe("/scan");
});
