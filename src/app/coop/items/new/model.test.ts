import { expect, it } from "vitest";
import { sampleMaker } from "../../../../../seed/demo";
import { emptyDraft, invalidFields, registrationPayload } from "./model";

it("requires positive craft quantities, a photo, an English story and both confirmations", () => {
  const d = emptyDraft();
  expect(invalidFields(d, 0)).toEqual([
    "firstName",
    "years",
    "region",
    "consentAt",
  ]);
  expect(invalidFields({ ...d, makerChoice: "sample" }, 0)).toEqual([
    "consentAt",
  ]);
  expect(invalidFields(d, 1)).toEqual([
    "title",
    "category",
    "materials",
    "hours",
    "price",
    "photo",
  ]);
  expect(invalidFields({ ...d, amharic: "ታሪክ" }, 2)).toEqual(["english"]);
  expect(invalidFields(d, 3)).toEqual(["vouch"]);
  expect(() => registrationPayload(d, [], sampleMaker)).toThrow();
});

it("preserves consent time and idempotency key across retries and can submit a sample maker to an empty store", () => {
  const draft = {
    ...emptyDraft(),
    makerChoice: "sample",
    consentAt: "2026-11-27T00:00:00.000Z",
    title: "Scarf",
    category: "Handwoven",
    materials: "Cotton",
    hours: "12",
    price: "1200",
    photo: "sample" as const,
    english: "Made by hand.",
    vouch: true,
  };
  const body = registrationPayload(draft, [], sampleMaker);
  expect(body.maker).toEqual({
    firstName: sampleMaker.firstName,
    practiceYears: sampleMaker.practiceYears,
    region: sampleMaker.region,
  });
  expect(body.requestId).toBe(draft.requestId);
  expect(
    registrationPayload({ ...draft, locked: true }, [], sampleMaker),
  ).toEqual(body);
  expect(
    registrationPayload(
      { ...draft, makerChoice: sampleMaker.id },
      [sampleMaker],
      sampleMaker,
    ).maker,
  ).toEqual({ id: sampleMaker.id });
  expect(() =>
    registrationPayload({ ...draft, consentAt: null }, [], sampleMaker),
  ).toThrow();
});
