import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import {
  sampleCooperative,
  sampleItem,
  sampleMaker,
  sampleStory,
} from "../../seed/demo";
import {
  cooperativeSchema,
  craftItemSchema,
  makerSchema,
} from "./domain/schemas";
import { sha256Hex } from "./domain/canonical";

it("keeps the sample narrative frozen in each language", () => {
  const digests = {
    en: "393ca281b25f490e250d657b1ae3654e39eb76f2106af9b9bc4a2e379fc0f3a9",
    am: "82e57d84e108ae74ced9637b08f9f6d4a561303a5faa4e25337ef7f571c14601",
  };
  for (const locale of ["en", "am"] as const) {
    const words = sampleStory[locale].split(/\s+/).length;
    expect(words).toBeGreaterThanOrEqual(100);
    expect(words).toBeLessThanOrEqual(130);
    expect(sha256Hex(sampleStory[locale])).toBe(digests[locale]);
  }
});
it("validates the scarf, its maker and cooperative and serves a small illustration", () => {
  expect(makerSchema.parse(sampleMaker).sampleData).toBe(true);
  expect(craftItemSchema.parse(sampleItem).sampleData).toBe(true);
  expect(
    cooperativeSchema.parse(
      sampleCooperative("11111111111111111111111111111111"),
    ).sampleData,
  ).toBe(true);
  expect(readFileSync("public/demo/scarf.svg").length).toBeLessThan(150_000);
});
