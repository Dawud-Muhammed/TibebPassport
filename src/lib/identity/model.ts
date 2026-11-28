import { z } from "zod";

export const roleSchema = z.enum([
  "buyer",
  "cooperative_owner",
  "cooperative_staff",
  "verifier",
  "admin",
  "support",
]);
export const applicationStatus = z.enum([
  "applied",
  "under_review",
  "visit_scheduled",
  "approved",
  "rejected",
  "suspended",
]);
export const verificationLevel = z.enum([
  "documents_checked",
  "field_verified",
]);
const label = (max: number) => z.string().trim().min(1).max(max);
export const phoneSchema = z.string().regex(/^\+[1-9]\d{7,14}$/);
export function contactValue(value: unknown) {
  const input = label(254).parse(value);
  if (input.includes("@")) return z.email().max(254).parse(input.toLowerCase());
  const compact = input.replace(/[\s()-]/g, "");
  return phoneSchema.parse(
    /^0\d{9}$/.test(compact) ? "+251" + compact.slice(1) : compact,
  );
}
export const addressSchema = z.object({
  id: z.uuid(),
  label: label(45),
  recipient: label(80),
  line: label(220),
  city: label(80),
  region: label(80),
  country: label(80),
  phone: phoneSchema,
});
export const accountSchema = z.object({
  id: z.uuid(),
  email: z.email().optional(),
  phone: phoneSchema.optional(),
  role: roleSchema,
  cooperativeId: z.uuid().optional(),
  demoAdmin: z.literal(true).optional(),
  displayName: z.string().trim().max(80),
  language: z.enum(["en", "am"]),
  calendar: z.enum(["gregory", "ethiopic"]).optional(),
  addresses: z.array(addressSchema).max(12),
  version: z.int().nonnegative(),
});
export type Account = z.infer<typeof accountSchema>;
const photo = z.uuid();
export const applicationSchema = z.object({
  id: z.uuid(),
  ownerId: z.uuid(),
  name: label(120),
  region: label(100),
  status: applicationStatus,
  secret: z.string().min(1),
  taxFingerprint: z.string().length(64).optional(),
  payoutFingerprint: z.string().length(64).optional(),
  papers: photo,
  chairId: photo,
  createdAt: z.iso.datetime(),
  notes: z.string().max(500).optional(),
  visitDate: z.iso.date().optional(),
  visit: z
    .object({
      verifier: z.uuid(),
      date: z.iso.datetime(),
      photo,
      notes: label(500),
      makersSeen: z.literal(true),
      workplaceSeen: z.literal(true),
      recordsSeen: z.literal(true),
    })
    .optional(),
  verifiedLevel: verificationLevel.optional(),
  reviewedAt: z.iso.datetime().optional(),
  recheckBy: z.iso.datetime().optional(),
});
export type CooperativeApplication = z.infer<typeof applicationSchema>;
const session = z.object({
  user: z.uuid(),
  version: z.int(),
  twoStep: z.boolean(),
  demoCredential: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .optional(),
  expires: z.number(),
});
const challenge = z.object({
  kind: z.enum(["login", "second", "link"]),
  contact: z.string(),
  sid: z.string(),
  user: z.uuid().optional(),
  version: z.int().optional(),
  first: z.string().optional(),
  intent: z.enum(["login", "register"]).optional(),
  displayName: label(80).optional(),
  attempts: z.int(),
  expires: z.number(),
});
const auditRow = z.object({
  id: z.uuid(),
  actor: z.string(),
  action: z.string(),
  target: z.string(),
  at: z.iso.datetime(),
});
const map = <T extends z.ZodType>(value: T) => z.record(z.string(), value);
export const stateSchema = z.object({
  users: map(accountSchema),
  applications: map(applicationSchema),
  sessions: map(session),
  challenges: map(challenge),
  rates: map(z.object({ count: z.int(), end: z.number() })),
  audit: z.array(auditRow),
});
export type IdentityState = z.infer<typeof stateSchema>;
export type Challenge = z.infer<typeof challenge>;
export const initialState = (): IdentityState => ({
  users: {},
  applications: {},
  sessions: {},
  challenges: {},
  rates: {},
  audit: [],
});
export const privateDetails = z.object({
  taxNumber: label(60),
  payoutBank: label(100),
  payoutAccount: label(110),
});
export class IdentityError extends Error {
  constructor(
    readonly en: string,
    readonly am: string,
  ) {
    super(en);
  }
}
export function requireThat(
  condition: unknown,
  en: string,
  am: string,
): asserts condition {
  if (!condition) throw new IdentityError(en, am);
}

const accountDestinations = new Set([
  "/cart",
  "/orders",
  "/saved",
  "/me",
  "/apply",
  "/messages",
  "/admin",
  "/admin/community",
  "/admin/operations",
  "/coop/insights",
  "/coop/catalog",
  "/coop/catalog/new",
]);

export function accountReturnPath(value: unknown) {
  if (typeof value !== "string") return null;
  const allowed =
    accountDestinations.has(value) ||
    /^\/(?:messages|products)\/[a-f\d-]{36}$/.test(value) ||
    /^\/coop\/catalog\/[a-f\d-]{36}(?:\/tags)?$/.test(value) ||
    /^\/orders\/[a-f\d-]{36}\/invoice$/.test(value) ||
    /^\/shop\/[a-zA-Z0-9_-]{1,80}$/.test(value) ||
    /^\/report\/[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(value);
  return allowed ? value : null;
}

export function accountEntryPath(mode: "login" | "register", next?: unknown) {
  const target = accountReturnPath(next);
  return (
    "/account/" + mode + (target ? "?next=" + encodeURIComponent(target) : "")
  );
}
