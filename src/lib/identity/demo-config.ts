import "server-only";
import { createHash } from "node:crypto";
import { parseDemoCredential } from "./demo-password";

export function demoAdminConfig() {
  if (process.env.SOLANA_CLUSTER !== "devnet") return null;
  const value = process.env.TIBEB_DEMO_ADMIN_CREDENTIAL?.trim();
  const credential = parseDemoCredential(value);
  if (!credential || !value) return null;
  return {
    credential,
    fingerprint: createHash("sha256").update(value).digest("hex"),
  };
}
