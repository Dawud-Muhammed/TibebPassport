import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";

it("loads the server SDK with a CommonJS-only require hook", () => {
  // Vercel's function loader rejects a CommonJS request for an ESM-only module.
  // A default Node 26 process accepts it, masking a cold-start failure.
  expect(() =>
    execFileSync(process.execPath, [
      "--no-experimental-require-module",
      "-e",
      "require('@metaplex-foundation/umi-bundle-defaults'); require('@solana/web3.js')",
    ]),
  ).not.toThrow();
});
