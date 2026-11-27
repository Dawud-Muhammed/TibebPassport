import serialize from "canonicalize";
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex } from "@noble/hashes/utils";

export function canonicalize(value: unknown): string {
  const result = serialize(value);
  if (result === undefined) throw new TypeError("Expected a JSON value.");
  return result;
}

export function sha256Hex(input: string | Uint8Array): string {
  return bytesToHex(
    sha256(typeof input === "string" ? new TextEncoder().encode(input) : input),
  );
}

/** Hash the original metadata, including extensions and both language versions. */
export function hashStoryDocument<T extends { tibeb: Record<string, unknown> }>(
  document: T,
): string {
  const tibeb = { ...document.tibeb };
  // The vouch itself is a signature over this digest.
  delete tibeb.vouch;
  return sha256Hex(canonicalize({ ...document, tibeb }));
}
