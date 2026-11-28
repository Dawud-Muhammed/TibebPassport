import "server-only";
import { z } from "zod";
import { requireThat } from "./model";
const service = () => process.env.TWILIO_VERIFY_SERVICE_SID?.trim();
export function signInAvailable() {
  return !!(
    service() &&
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
    process.env.TWILIO_AUTH_TOKEN?.trim() &&
    (process.env.VERCEL !== "1" ||
      (process.env.UPSTASH_REDIS_REST_URL &&
        process.env.UPSTASH_REDIS_REST_TOKEN))
  );
}
async function verifyApi(path: string, form: Record<string, string>) {
  requireThat(
    signInAvailable(),
    "Sign-in codes are unavailable right now. Please come back later.",
    "የመግቢያ ኮድ አሁን አይገኝም። ቆይተው ይሞክሩ።",
  );
  const auth = Buffer.from(
    [process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN].join(":"),
  ).toString("base64");
  return fetch(
    "https://verify.twilio.com/v2/Services/" +
      encodeURIComponent(service()!) +
      "/" +
      path,
    {
      method: "POST",
      headers: { authorization: "Basic " + auth },
      body: new URLSearchParams(form),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    },
  );
}
export async function sendCode(to: string) {
  const response = await verifyApi("Verifications", {
    To: to,
    Channel: to.includes("@") ? "email" : "sms",
  });
  requireThat(
    response.ok,
    "Your code could not be sent. Check your number or email and try again later.",
    "ኮዱ አልተላከም። ስልኩን ወይም ኢሜይሉን ያረጋግጡና ቆይተው ይሞክሩ።",
  );
  return z
    .object({
      sid: z.string().regex(/^VE[a-f\d]{32}$/i),
      status: z.literal("pending"),
    })
    .parse(await response.json()).sid;
}
export async function checkCode(sid: string, code: string, to: string) {
  const response = await verifyApi("VerificationCheck", {
    VerificationSid: sid,
    Code: code,
  });
  if (response.status === 404 || response.status === 400) return false;
  if (!response.ok) throw new Error("Verification service unavailable");
  const result = z
    .object({ status: z.string(), to: z.string(), sid: z.string() })
    .parse(await response.json());
  return (
    result.status === "approved" &&
    result.sid === sid &&
    result.to.toLowerCase() === to
  );
}
