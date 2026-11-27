import { expect, it } from "vitest";
import { sampleCooperative, sampleItem, sampleMaker } from "../../../seed/demo";
import {
  addressSchema,
  bilingualTextSchema,
  checkIds,
  craftItemSchema,
  makerSchema,
  saleReceiptSchema,
  verificationReportSchema,
} from "./schemas";
import { buildStoryDocument } from "./story";

const address = "1".repeat(32);
const stamp = "2026-11-27T00:00:00.000Z";
const input = {
  item: sampleItem,
  maker: sampleMaker,
  cooperative: sampleCooperative(address),
  origin: "https://passport.example",
  assetAddress: address,
};

it("normalizes pasted whitespace and controls and rejects oversized names and stories", () => {
  expect(bilingualTextSchema.parse({ en: "  A\n\t hand\x07 loom  " }).en).toBe(
    "A hand loom",
  );
  expect(
    bilingualTextSchema.safeParse({ en: "text", am: "ሀ".repeat(1201) }).success,
  ).toBe(false);
  expect(
    makerSchema.safeParse({ ...sampleMaker, firstName: { en: "a".repeat(81) } })
      .success,
  ).toBe(false);
  expect(bilingualTextSchema.safeParse({ en: "  \x00   " }).success).toBe(
    false,
  );
});

it("requires public consent with a timestamp and positive prices", () => {
  for (const patch of [
    { consent: { granted: false, at: stamp } },
    { consent: { granted: true, at: "today" } },
    { consent: undefined },
    { priceEtb: -1 },
  ]) {
    expect(craftItemSchema.safeParse({ ...sampleItem, ...patch }).success).toBe(
      false,
    );
  }
  expect(craftItemSchema.parse(sampleItem).consent).toEqual(sampleItem.consent);
});

it("accepts only keys encoding exactly 32 bytes", () => {
  expect(addressSchema.safeParse(address).success).toBe(true);
  for (const bad of ["z".repeat(32), "0".repeat(32), "1".repeat(33)]) {
    expect(addressSchema.safeParse(bad).success).toBe(false);
  }
});

it("builds Metaplex metadata with sample disclosure and maker consent", () => {
  const story = buildStoryDocument(input);
  expect(story.description).toBe(sampleItem.story.en);
  expect(story.external_url).toBe(`https://passport.example/p/${address}`);
  expect(story.properties.files[0]).toEqual({
    uri: "https://passport.example/demo/scarf.svg",
    type: "image/svg+xml",
  });
  expect(story.tibeb.vouch).toBeUndefined();
  expect(story.tibeb.consent).toEqual(sampleItem.consent);
  expect(story.tibeb.sampleData).toBe(true);
  expect(() =>
    buildStoryDocument({
      ...input,
      item: { ...sampleItem, image: "https://other.example/craft.png" },
    }),
  ).toThrow(/hosted/);
  expect(() =>
    buildStoryDocument({
      ...input,
      maker: { ...sampleMaker, id: "someone-else" },
    }),
  ).toThrow(/match/);
});

it("enforces unique checks and rejects verified reports with failed checks", () => {
  const report = {
    address,
    owner: address,
    proof: {},
    checkedAt: stamp,
    verdict: "verified",
    checks: checkIds.map((id) => ({
      id,
      status: "pass",
      explanation: { en: "Passed." },
    })),
  };
  expect(verificationReportSchema.safeParse(report).success).toBe(true);
  expect(
    verificationReportSchema.safeParse({
      ...report,
      checks: report.checks.map((check) => ({
        ...check,
        id: "issuer_verified",
      })),
    }).success,
  ).toBe(false);
  expect(
    verificationReportSchema.safeParse({
      ...report,
      checks: report.checks.map((check) => ({ ...check, status: "fail" })),
    }).success,
  ).toBe(false);
});

it("requires a safe-integer price and a commission within the payment", () => {
  const sale = {
    signature: "1".repeat(64),
    assetAddress: address,
    itemId: "scarf",
    buyer: address,
    cooperativeWallet: address,
    treasuryWallet: address,
    priceLamports: 100,
    commissionLamports: 5,
    priceEtb: 1200,
    soldAt: stamp,
  };
  expect(saleReceiptSchema.safeParse(sale).success).toBe(true);
  expect(
    saleReceiptSchema.safeParse({ ...sale, commissionLamports: 101 }).success,
  ).toBe(false);
  expect(
    saleReceiptSchema.safeParse({
      ...sale,
      priceLamports: Number.MAX_SAFE_INTEGER + 1,
    }).success,
  ).toBe(false);
});

it("allows a local server to serve the signed metadata and sample image", () => {
  for (const origin of ["http://localhost:3000", "http://127.0.0.1:3000"]) {
    const story = buildStoryDocument({ ...input, origin });
    expect(story.image).toBe(origin + "/demo/scarf.svg");
    expect(story.external_url).toBe(origin + "/p/" + address);
  }
});
