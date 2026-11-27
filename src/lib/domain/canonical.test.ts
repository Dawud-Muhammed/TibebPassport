import { expect, it } from "vitest";
import { canonicalize, hashStoryDocument, sha256Hex } from "./canonical";

it("orders object keys by UTF-16 code units as in RFC 8785 section 3.2.3", () => {
  const keys = ["€", "\r", "דּ", "1", "😀", "\u0080", "ö"];
  const expected = ["\r", "1", "\u0080", "ö", "€", "😀", "דּ"];
  expect(canonicalize(Object.fromEntries(keys.map((k) => [k, true])))).toBe(
    "{" + expected.map((k) => JSON.stringify(k) + ":true").join(",") + "}",
  );
});

it("canonicalizes numeric notation, Unicode and nested keys without rearranging arrays", () => {
  expect(
    canonicalize({ b: [{ z: "ጥበብ", a: 1e-7 }, -0, 1e20, true], a: null }),
  ).toBe('{"a":null,"b":[{"a":1e-7,"z":"ጥበብ"},0,100000000000000000000,true]}');
  expect(() => canonicalize(Infinity)).toThrow();
  expect(() => canonicalize("\ud800")).toThrow();
  expect(() => canonicalize(undefined)).toThrow();
});

it("hashes the UTF-8 bytes of the canonical text with SHA-256", () => {
  expect(sha256Hex("abc")).toBe(
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
  );
  expect(sha256Hex("ጥበብ")).toBe(sha256Hex(new TextEncoder().encode("ጥበብ")));
});

it("excludes only the vouch envelope, preserves the input and commits all other fields", () => {
  const unsigned = {
    symbol: "TIBEB",
    tibeb: { story: { am: "ሽመና", en: "Weaving." } },
  };
  const signed = {
    ...unsigned,
    tibeb: { ...unsigned.tibeb, vouch: { signature: "proof" } },
  };
  const expected = hashStoryDocument(unsigned);
  expect(hashStoryDocument(signed)).toBe(expected);
  expect(signed.tibeb.vouch.signature).toBe("proof");
  expect(
    hashStoryDocument({
      tibeb: { story: { en: "Weaving.", am: "ሽመና" } },
      symbol: "TIBEB",
    }),
  ).toBe(expected);
  expect(
    hashStoryDocument({ ...signed, vouch: "additional top-level field" }),
  ).not.toBe(expected);
  expect(
    hashStoryDocument({
      ...signed,
      tibeb: { ...signed.tibeb, newField: true },
    }),
  ).not.toBe(expected);
  expect(
    hashStoryDocument({
      ...signed,
      tibeb: { story: { ...signed.tibeb.story, am: " ሽመና" } },
    }),
  ).not.toBe(expected);
});
