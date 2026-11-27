import bs58 from "bs58";
import nacl from "tweetnacl";
import { expect, it } from "vitest";
import { signVouch, verifyVouch, vouchMessage } from "./vouch";

it("binds the cooperative signature to one asset, digest and maker", () => {
  const cooperative = nacl.sign.keyPair();
  const signer = bs58.encode(cooperative.publicKey);
  const asset = bs58.encode(nacl.sign.keyPair().publicKey);
  const digest = "ac".repeat(32);
  const message = vouchMessage(asset, digest, "entoto-maker");
  expect(message).toEqual(`tibeb:v1|${asset}|${digest}|entoto-maker`);
  const signed = signVouch(message, cooperative.secretKey);
  expect(verifyVouch(signed, message, signer)).toBe(true);
  expect(
    verifyVouch(signed, vouchMessage(signer, digest, "entoto-maker"), signer),
  ).toBe(false);
  expect(
    verifyVouch(
      signed,
      vouchMessage(asset, "00".repeat(32), "entoto-maker"),
      signer,
    ),
  ).toBe(false);
  expect(
    verifyVouch(signed, vouchMessage(asset, digest, "other-maker"), signer),
  ).toBe(false);
  expect(verifyVouch(signed, message, asset)).toBe(false);
  expect(verifyVouch({ ...signed, signer: asset }, message, asset)).toBe(false);
});

it("rejects malformed, missing, or substituted signatures", () => {
  const key = nacl.sign.keyPair();
  const message = vouchMessage("asset", "digest", "maker");
  const signed = signVouch(message, key.secretKey);
  for (const signature of [
    "",
    "not-valid!",
    "1".repeat(89),
    bs58.encode(new Uint8Array(64)),
  ]) {
    expect(verifyVouch({ ...signed, signature }, message, signed.signer)).toBe(
      false,
    );
  }
  expect(verifyVouch(undefined, message, signed.signer)).toBe(false);
  expect(verifyVouch({ ...signed, signer: "bad!" }, message, "bad!")).toBe(
    false,
  );
});
