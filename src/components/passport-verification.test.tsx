// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { PassportVerdict, PassportLoading } from "./passport-verification";
import type { VerificationReport } from "@/lib/domain/types";

afterEach(cleanup);
const report: VerificationReport = {
  verdict: "verified",
  address: "1".repeat(32),
  owner: null,
  checks: [],
  checkedAt: new Date().toISOString(),
  proof: {},
};

it("names the vouching cooperative for a verified verdict", () => {
  render(
    <PassportVerdict
      locale="en"
      report={report}
      cooperative="Sample weavers"
    />,
  );
  expect(screen.getByText("Vouched for by Sample weavers")).toBeDefined();
});
it("warns against relying on an unverified record", () => {
  render(
    <PassportVerdict
      locale="en"
      report={{ ...report, verdict: "unverified" }}
    />,
  );
  expect(
    screen.getByText("Unverified: do not rely on this record"),
  ).toBeDefined();
});
it("shows a retry when Solana is unavailable", () => {
  render(
    <PassportVerdict
      locale="en"
      report={{ ...report, verdict: "unavailable" }}
    />,
  );
  expect(
    screen.getByRole("link", { name: "Try again" }).getAttribute("href"),
  ).toBe("/p/" + report.address);
  expect(screen.queryByText("Verified")).toBeNull();
});
it("renders a bilingual loading state before results arrive", () => {
  render(<PassportLoading locale="am" />);
  expect(screen.getByRole("status").textContent).toContain("ማጣራትን");
});
