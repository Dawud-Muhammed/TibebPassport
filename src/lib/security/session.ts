import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { jwtVerify, SignJWT } from "jose";
import { getServerEnv } from "../env";
import { getStore } from "../store";
import { ApiError } from "./api";

export const coopSessionCookie = "tibeb-coop";
const lifetime = 8 * 60 * 60;
const issuer = "tibeb-passport";
const audience = "cooperative-console";
const subject = "verified-cooperative";

export function clientIp(request: Request) {
  // Only Vercel's own forwarding metadata is authoritative on its deployment.
  const candidate =
    process.env.VERCEL === "1"
      ? request.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
      : null;
  return candidate && isIP(candidate) ? candidate : "local";
}

function signingKey() {
  const env = getServerEnv();
  if (!env.SESSION_SECRET || !env.COOP_ACCESS_CODE)
    throw new Error("Cooperative sessions are not configured.");
  return createHmac("sha256", env.SESSION_SECRET)
    .update(`tibeb:session:v1|${env.COOP_ACCESS_CODE}`)
    .digest();
}

export async function hasCoopAccess(token?: string) {
  if (!getServerEnv().COOP_ACCESS_CODE) return true;
  if (!token || token.length > 2048) return false;
  try {
    await jwtVerify(token, signingKey(), {
      algorithms: ["HS256"],
      issuer,
      audience,
      subject,
      requiredClaims: ["exp", "iat"],
      maxTokenAge: lifetime,
    });
    return true;
  } catch {
    return false;
  }
}

export async function requireCooperative(request: Request) {
  const value = request.headers
    .get("cookie")
    ?.split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(`${coopSessionCookie}=`))
    ?.slice(coopSessionCookie.length + 1);
  if (!(await hasCoopAccess(value)))
    throw new ApiError(
      401,
      "ACCESS_REQUIRED",
      "Enter the cooperative access code.",
    );
}

export async function openCoopSession(request: Request, code: string) {
  const env = getServerEnv();
  const response = Response.json({ ok: true });
  if (!env.COOP_ACCESS_CODE) return response;
  const allowed = await getStore().consumeMint(
    clientIp(request),
    12,
    500,
    Date.now(),
    { scope: "login" },
  );
  if (!allowed)
    throw new ApiError(
      429,
      "ACCESS_LIMIT",
      "Too many sign-in attempts. Try again in the next hour.",
    );
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (!timingSafeEqual(digest(code), digest(env.COOP_ACCESS_CODE)))
    throw new ApiError(
      401,
      "INVALID_CODE",
      "Check the cooperative access code and try again.",
    );
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(issuer)
    .setAudience(audience)
    .setSubject(subject)
    .setIssuedAt()
    .setExpirationTime(`${lifetime}s`)
    .sign(signingKey());
  const secure =
    new URL(env.NEXT_PUBLIC_APP_URL).protocol === "https:" ? "; Secure" : "";
  response.headers.set(
    "set-cookie",
    `${coopSessionCookie}=${token}; Path=/; Max-Age=${lifetime}; HttpOnly; SameSite=Lax${secure}`,
  );
  return response;
}
