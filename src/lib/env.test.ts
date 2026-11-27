import { describe, expect, it } from "vitest";
import { readServerEnv } from "./env-schema";
import { publicSchema } from "./env-public";

describe("environment boundaries", () => {
  it("boots the local read-only app and requires an explicit network for chain work", () => {
    const env = readServerEnv({});
    expect(env.SOLANA_CLUSTER).toBeUndefined();
    expect(env.TIBEB_COMMISSION_BPS).toBe(500);
    expect(env.MINT_LIMIT_PER_HOUR).toBe(3);
    expect(readServerEnv({ SOLANA_CLUSTER: "devnet" }).SOLANA_CLUSTER).toBe(
      "devnet",
    );
    expect(() => readServerEnv({ SOLANA_CLUSTER: "mainnet-beta" })).toThrow(
      /SOLANA_CLUSTER/,
    );
  });
  it("keeps only the site origin in public configuration", () => {
    expect(publicSchema.parse({ COOP_SECRET_KEY: "private" })).toEqual({
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    });
    expect(publicSchema.parse({ NEXT_PUBLIC_APP_URL: "http://127.0.0.1:3100" }).NEXT_PUBLIC_APP_URL).toBe("http://127.0.0.1:3100");
    expect(() =>
      publicSchema.parse({ NEXT_PUBLIC_APP_URL: "https://example.com/other" }),
    ).toThrow();
  });
  it("requires both shared-store credentials and a session secret for restricted access", () => {
    expect(() =>
      readServerEnv({ UPSTASH_REDIS_REST_TOKEN: "private" }),
    ).toThrow(/UPSTASH/);
    expect(() => readServerEnv({ COOP_ACCESS_CODE: "private" })).toThrow(
      /SESSION_SECRET/,
    );
    expect(() => readServerEnv({ SESSION_SECRET: "private" })).toThrow(
      /^Invalid environment configuration for SESSION_SECRET\./,
    );
    expect(
      readServerEnv({ SESSION_SECRET: "", COOP_ACCESS_CODE: "" })
        .COOP_ACCESS_CODE,
    ).toBeUndefined();
  });
  it("enforces commission and limit boundaries", () => {
    expect(() => readServerEnv({ TIBEB_COMMISSION_BPS: "10001" })).toThrow();
    expect(() => readServerEnv({ MINT_LIMIT_PER_DAY: "0" })).toThrow();
  });
});
