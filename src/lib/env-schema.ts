import { z } from "zod";
import { publicSchema } from "./env-public";

const optionalText = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().min(1).optional(),
);
const sessionKey = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().min(32).optional(),
);
const restUrl = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.url({ protocol: /^https$/ }).optional(),
);
const pubkey = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z
    .string()
    .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
    .optional(),
);

const serverSchema = publicSchema
  .extend({
    SOLANA_CLUSTER: z.literal("devnet").optional(),
    SOLANA_RPC_URL: z.url({ protocol: /^https?$/ }).default("https://api.devnet.solana.com"),
    COOP_SECRET_KEY: optionalText,
    DEMO_BUYER_SECRET_KEY: optionalText,
    FORGER_SECRET_KEY: optionalText,
    TIBEB_TREASURY_PUBKEY: pubkey,
    TIBEB_COMMISSION_BPS: z.coerce
      .number()
      .int()
      .min(0)
      .max(10_000)
      .default(500),
    DEMO_ETB_PER_SOL: z.coerce.number().positive().default(15_000),
    COOP_ACCESS_CODE: optionalText,
    SESSION_SECRET: sessionKey,
    UPSTASH_REDIS_REST_URL: restUrl,
    UPSTASH_REDIS_REST_TOKEN: optionalText,
    MINT_LIMIT_PER_HOUR: z.coerce.number().int().positive().default(3),
    MINT_LIMIT_PER_DAY: z.coerce.number().int().positive().default(25),
  })
  .superRefine((config, context) => {
    if (
      Boolean(config.UPSTASH_REDIS_REST_URL) !==
      Boolean(config.UPSTASH_REDIS_REST_TOKEN)
    ) {
      context.addIssue({
        code: "custom",
        path: ["UPSTASH_REDIS_REST_URL"],
        message: "Configure both Upstash credentials.",
      });
    }
    if (config.COOP_ACCESS_CODE && !config.SESSION_SECRET) {
      context.addIssue({
        code: "custom",
        path: ["SESSION_SECRET"],
        message: "Required for a gated cooperative console.",
      });
    }
  });

export function readServerEnv(source: Record<string, string | undefined>) {
  const config = serverSchema.safeParse(source);
  if (config.success) return config.data;
  const fields = [
    ...new Set(config.error.issues.map((issue) => issue.path.join("."))),
  ];
  throw new Error(
    `Invalid environment configuration for ${fields.join(", ")}. See .env.example.`,
  );
}
