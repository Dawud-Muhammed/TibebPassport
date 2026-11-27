import { describe, it, expect } from "vitest";
import { passportAddress } from "./parse";
import { cameraFailure } from "./camera";

const origin = "https://tibeb.example",
  address = "1".repeat(32);

describe("passport scanner", () => {
  it("accepts an exact 32-byte address or an own-origin passport URL", () => {
    for (const input of [
      address,
      ` ${address} `,
      `${origin}/p/${address}`,
      `${origin}/p/${address}/?share=1`,
    ]) {
      expect(passportAddress(input, origin)).toBe(address);
    }
  });
  it("rejects a foreign origin, credentials, different route and invalid address", () => {
    for (const input of [
      "",
      address.slice(1),
      "0".repeat(32),
      `https://foreign.example/p/${address}`,
      `https://me@tibeb.example/p/${address}`,
      `${origin}/p/${address}/extra`,
      `${origin}/shop/${address}`,
      `https://tibeb.example.example/p/${address}`,
    ]) {
      expect(passportAddress(input, origin)).toBeNull();
    }
  });
  it("distinguishes denied access, missing hardware and a busy camera", () => {
    expect(cameraFailure(new DOMException("", "NotAllowedError"))).toBe(
      "denied",
    );
    expect(cameraFailure(new DOMException("", "NotFoundError"))).toBe(
      "missing",
    );
    expect(cameraFailure(new DOMException("", "NotReadableError"))).toBe(
      "busy",
    );
  });
});
