import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { z } from "zod";
import { calendarCookie } from "@/lib/i18n/calendar";
import { localeCookie } from "@/lib/i18n";
import {
  changeIdentity,
  readIdentity,
  digest,
  event,
  validCoop,
  activeActor,
} from "./data";
import { contactValue, requireThat } from "./model";
import type { Challenge, Account, IdentityState } from "./model";
import { demoAdminConfig } from "./demo-config";
import { matchesDemoCredential } from "./demo-password";
import { sendCode, checkCode, signInAvailable } from "./provider";

const sessionCookie = "tibeb-account",
  challengeCookie = "tibeb-code";
const challengeMs = 10 * 60_000;
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;
const randomToken = () => randomBytes(32).toString("base64url");
const accountFor = (s: IdentityState, c: string) =>
  Object.values(s.users).find((u) => u.email === c || u.phone === c);
function adminPair() {
  try {
    const email = contactValue(process.env.TIBEB_ADMIN_EMAIL),
      phone = contactValue(process.env.TIBEB_ADMIN_PHONE);
    if (email.includes("@") && phone.startsWith("+")) return { email, phone };
  } catch {}
  return null;
}
function bootstrapPartner(contact: string) {
  const pair = adminPair();
  return pair?.email === contact
    ? pair.phone
    : pair?.phone === contact
      ? pair.email
      : undefined;
}
export function accountForSession(
  s: IdentityState,
  token: string,
  now = Date.now(),
): Account | null {
  const session = s.sessions[digest(token)];
  if (!session || session.expires <= now) return null;
  const user = s.users[session.user];
  if (!user || user.version !== session.version) return null;
  if (session.demoCredential) {
    const config = demoAdminConfig();
    return user.demoAdmin &&
      user.role === "admin" &&
      config?.fingerprint === session.demoCredential
      ? user
      : null;
  }
  if (user.demoAdmin || (user.role !== "buyer" && !session.twoStep))
    return null;
  if (user.role.startsWith("cooperative_") && !validCoop(s, user.cooperativeId))
    return { ...user, role: "buyer", cooperativeId: undefined };
  return user;
}
export async function currentAccount() {
  const token = (await cookies()).get(sessionCookie)?.value;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return accountForSession(await readIdentity(), token);
}
export async function requireAccount() {
  const account = await currentAccount();
  requireThat(account, "Sign in to continue.", "ለመቀጠል ይግቡ።");
  return account;
}
export async function signInDemoAdmin(email: unknown, password: unknown) {
  const config = demoAdminConfig();
  requireThat(
    config,
    "Demo administrator sign-in is closed.",
    "የሙከራ አስተዳዳሪ መግቢያ ዝግ ነው።",
  );
  const [jar, h] = await Promise.all([cookies(), headers()]);
  const ip =
    (process.env.VERCEL === "1" ? h.get("x-vercel-forwarded-for") : null)
      ?.split(",")[0]
      ?.trim() || "local";
  const now = Date.now();
  await changeIdentity((s) => {
    prune(s, now);
    for (const [key, limit] of [
      [digest("demo-login:" + ip), 8],
      ["demo-login-total", 80],
    ] as const) {
      const bucket = s.rates[key] ?? { count: 0, end: now + 10 * 60_000 };
      requireThat(
        bucket.count < limit,
        "Too many sign-in attempts. Try again in ten minutes.",
        "ብዙ ጊዜ ለመግባት ሞክረዋል። ከአስር ደቂቃ በኋላ ይሞክሩ።",
      );
      bucket.count++;
      s.rates[key] = bucket;
    }
  });
  requireThat(
    await matchesDemoCredential(config.credential, email, password),
    "Check your demo email and password.",
    "የሙከራ ኢሜይሉንና የይለፍ ቃሉን ያረጋግጡ።",
  );
  const oldToken = jar.get(sessionCookie)?.value;
  const oldChallenge = jar.get(challengeCookie)?.value;
  const token = randomToken();
  const ttl = 2 * 3600;
  await changeIdentity((s) => {
    let account = Object.values(s.users).find((row) => row.demoAdmin);
    if (!account) {
      const language = jar.get(localeCookie)?.value === "am" ? "am" : "en";
      account = {
        id: randomUUID(),
        role: "admin",
        demoAdmin: true,
        version: 0,
        displayName: language === "am" ? "የሙከራ አስተዳዳሪ" : "Demo administrator",
        language,
        addresses: [],
      };
      s.users[account.id] = account;
      event(s, account.id, "demo_admin_created", account.id);
    }
    requireThat(
      account.role === "admin",
      "Administrator access has been removed.",
      "የአስተዳዳሪነት መብት ተወግዷል።",
    );
    if (oldToken) delete s.sessions[digest(oldToken)];
    if (oldChallenge) delete s.challenges[digest(oldChallenge)];
    s.sessions[digest(token)] = {
      user: account.id,
      version: account.version,
      twoStep: false,
      demoCredential: config.fingerprint,
      expires: now + ttl * 1000,
    };
    event(s, account.id, "demo_admin_signed_in", account.id);
  });
  jar.delete(challengeCookie);
  jar.set(sessionCookie, token, { ...cookieOptions, maxAge: ttl });
}

function prune(s: IdentityState, now: number) {
  for (const [k, v] of Object.entries(s.sessions))
    if (v.expires <= now) delete s.sessions[k];
  for (const [k, v] of Object.entries(s.challenges))
    if (v.expires <= now) delete s.challenges[k];
  for (const [k, v] of Object.entries(s.rates))
    if (v.end <= now) delete s.rates[k];
}
async function start(
  challenge: Omit<Challenge, "sid" | "expires" | "attempts">,
) {
  requireThat(
    signInAvailable(),
    "Sign-in codes are unavailable right now. Please come back later.",
    "የመግቢያ ኮድ አሁን አይገኝም። ቆይተው ይሞክሩ።",
  );
  const h = await headers(),
    jar = await cookies();
  const ip =
    (process.env.VERCEL === "1" ? h.get("x-vercel-forwarded-for") : null)
      ?.split(",")[0]
      ?.trim() || "local";
  const now = Date.now(),
    token = randomToken(),
    prior = jar.get(challengeCookie)?.value;
  await changeIdentity((s) => {
    prune(s, now);
    for (const [key, limit, ms] of [
      [digest("contact:" + challenge.contact), 5, 3600000],
      [digest("address:" + ip), 30, 3600000],
      ["site", 400, 86400000],
    ] as const) {
      const bucket = s.rates[key] ?? { count: 0, end: now + ms };
      requireThat(
        bucket.count < limit,
        "Too many codes were requested. Please try again later.",
        "ብዙ ኮዶች ተጠይቀዋል። ቆይተው ይሞክሩ።",
      );
      bucket.count++;
      s.rates[key] = bucket;
    }
  });
  const sid = await sendCode(challenge.contact);
  await changeIdentity((s) => {
    if (prior) delete s.challenges[digest(prior)];
    s.challenges[digest(token)] = {
      ...challenge,
      sid,
      expires: now + challengeMs,
      attempts: 0,
    };
  });
  jar.set(challengeCookie, token, {
    ...cookieOptions,
    maxAge: challengeMs / 1000,
  });
}
export function beginLogin(
  contact: unknown,
  intent: "login" | "register",
  displayName?: unknown,
) {
  return start({
    kind: "login",
    contact: contactValue(contact),
    intent,
    displayName:
      intent === "register"
        ? z.string().trim().min(1).max(80).parse(displayName)
        : undefined,
  });
}
export async function beginLink(value: unknown) {
  const actor = await requireAccount(),
    contact = contactValue(value),
    state = await readIdentity();
  requireThat(
    !actor.demoAdmin &&
      !bootstrapPartner(contact) &&
      !accountFor(state, contact) &&
      !actor[contact.includes("@") ? "email" : "phone"],
    "Use an unused contact of the other kind.",
    "ለሌላ መለያ ያልተጠቀሙበትን ሌላኛውን የመገናኛ መንገድ ይጠቀሙ።",
  );
  await start({
    kind: "link",
    contact,
    user: actor.id,
    version: actor.version,
  });
}
export async function pendingChallenge() {
  const token = (await cookies()).get(challengeCookie)?.value;
  if (!token) return null;
  const challenge = (await readIdentity()).challenges[digest(token)];
  if (!challenge || challenge.expires <= Date.now() || challenge.attempts >= 5)
    return null;
  return {
    kind: challenge.kind,
    intent: challenge.intent,
    channel: challenge.contact.includes("@") ? "email" : "sms",
  };
}
export async function finishCode(value: unknown) {
  const code = z
      .string()
      .regex(/^\d{4,10}$/)
      .parse(value),
    jar = await cookies(),
    token = jar.get(challengeCookie)?.value;
  requireThat(token, "Request a new code.", "አዲስ ኮድ ይጠይቁ።");
  const key = digest(token);
  const challenge = await changeIdentity((s) => {
    const entry = s.challenges[key];
    requireThat(
      entry && entry.expires > Date.now() && entry.attempts < 5,
      "Your code has expired. Request a new one.",
      "ኮድዎ ጊዜው አልፎበታል። አዲስ ኮድ ይጠይቁ።",
    );
    entry.attempts++;
    return { ...entry };
  });
  requireThat(
    await checkCode(challenge.sid, code, challenge.contact),
    "That code did not match. Check the message and try again.",
    "ኮዱ አልተዛመደም። መልእክቱን ይፈትሹና ደግመው ይሞክሩ።",
  );
  const oldToken = jar.get(sessionCookie)?.value,
    sessionToken = randomToken();
  const result = await changeIdentity((s) => {
    requireThat(
      s.challenges[key]?.sid === challenge.sid &&
        challenge.expires > Date.now(),
      "Request a fresh code.",
      "አዲስ ኮድ ይጠይቁ።",
    );
    delete s.challenges[key];
    const { kind, contact } = challenge;
    if (kind === "link") {
      const actor = oldToken ? accountForSession(s, oldToken) : null;
      requireThat(
        actor &&
          actor.id === challenge.user &&
          actor.version === challenge.version,
        "Sign in and try again.",
        "ይግቡና እንደገና ይሞክሩ።",
      );
      const u = s.users[actor.id]!,
        field = contact.includes("@") ? "email" : "phone";
      requireThat(
        !u[field] && !accountFor(s, contact) && !bootstrapPartner(contact),
        "This contact cannot be linked.",
        "ይህን አድራሻ ማገናኘት አይቻልም።",
      );
      u[field] = contact;
      event(s, u.id, "contact_linked", u.id);
      return { type: "linked" } as const;
    }
    const first = kind === "second" ? challenge.first! : contact;
    let u = accountFor(s, first);
    const adminOther = bootstrapPartner(first);
    const other =
      adminOther ||
      (u && u.role !== "buyer"
        ? first.includes("@")
          ? u.phone
          : u.email
        : undefined);
    if (kind === "login" && !u && !adminOther && challenge.intent === "login")
      return { type: "unregistered" } as const;
    if (kind === "login" && other)
      return {
        type: "second",
        other,
        first,
        user: u?.id,
        version: u?.version,
      } as const;
    if (kind === "second") {
      requireThat(
        other === contact &&
          u?.id === challenge.user &&
          u?.version === challenge.version,
        "Account access changed. Sign in again.",
        "የመለያ መዳረሻ ተቀይሯል። እንደገና ይግቡ።",
      );
      const otherAccount = accountFor(s, contact);
      requireThat(
        !otherAccount || otherAccount.id === u?.id,
        "The two contacts belong to different accounts.",
        "ሁለቱ አድራሻዎች የተለያዩ መለያዎች ናቸው።",
      );
    }
    requireThat(
      !u || u.role === "buyer" || kind === "second",
      "Both phone and email are required for this account.",
      "ለዚህ መለያ ስልክና ኢሜይል ያስፈልጋሉ።",
    );
    if (!u) {
      u = {
        id: randomUUID(),
        role: "buyer",
        displayName: challenge.displayName ?? "",
        addresses: [],
        version: 0,
        calendar:
          jar.get(calendarCookie)?.value === "ethiopic"
            ? "ethiopic"
            : "gregory",
        language: jar.get(localeCookie)?.value === "am" ? "am" : "en",
        [first.includes("@") ? "email" : "phone"]: first,
      };
      s.users[u.id] = u;
      event(s, u.id, "account_created", u.id);
    }
    if (adminOther && kind === "second") {
      const pair = adminPair()!;
      requireThat(
        (!u.email || u.email === pair.email) &&
          (!u.phone || u.phone === pair.phone),
        "These contacts do not match the administrator account.",
        "እነዚህ አድራሻዎች ከአስተዳዳሪው መለያ ጋር አይዛመዱም።",
      );
      if (u.role !== "admin") {
        u.version++;
        event(s, u.id, "administrator_activated", u.id);
      }
      Object.assign(u, pair, { role: "admin" });
    }
    const ttl = u.role === "buyer" ? 7 * 86400 : 8 * 3600;
    if (oldToken) delete s.sessions[digest(oldToken)];
    s.sessions[digest(sessionToken)] = {
      user: u.id,
      version: u.version,
      twoStep: kind === "second",
      expires: Date.now() + ttl * 1000,
    };
    event(s, u.id, "signed_in", u.id);
    return {
      type: "session",
      ttl,
      locale: u.language,
      calendar: u.calendar ?? "gregory",
    } as const;
  });
  jar.delete(challengeCookie);
  if (result.type === "second")
    await start({
      kind: "second",
      contact: result.other,
      first: result.first,
      user: result.user,
      version: result.version,
      intent: challenge.intent,
      displayName: challenge.displayName,
    });
  if (result.type === "session") {
    jar.set(sessionCookie, sessionToken, {
      ...cookieOptions,
      maxAge: result.ttl,
    });
    jar.set(calendarCookie, result.calendar, {
      ...cookieOptions,
      maxAge: 31536000,
    });
    jar.set(localeCookie, result.locale, {
      ...cookieOptions,
      httpOnly: false,
      maxAge: 31536000,
    });
  }
  return result.type;
}
export async function cancelCode() {
  const jar = await cookies(),
    token = jar.get(challengeCookie)?.value;
  if (token)
    await changeIdentity((s) => {
      delete s.challenges[digest(token)];
    });
  jar.delete(challengeCookie);
}
export async function endSession() {
  const jar = await cookies(),
    token = jar.get(sessionCookie)?.value;
  await cancelCode();
  if (token)
    await changeIdentity((s) => {
      const who = s.sessions[digest(token)]?.user;
      delete s.sessions[digest(token)];
      if (who) event(s, who, "signed_out", who);
    });
  jar.delete(sessionCookie);
}
export async function updateProfile(name: unknown, language: unknown) {
  const actor = await requireAccount(),
    displayName = z.string().trim().min(1).max(80).parse(name),
    locale = z.enum(["en", "am"]).parse(language);
  await changeIdentity((s) => {
    activeActor(s, actor);
    Object.assign(s.users[actor.id]!, { displayName, language: locale });
    event(s, actor.id, "profile_updated", actor.id);
  });
  (await cookies()).set(localeCookie, locale, {
    ...cookieOptions,
    httpOnly: false,
    maxAge: 31536000,
  });
}

export async function setCalendar(value: unknown) {
  const calendar = z.enum(["gregory", "ethiopic"]).parse(value);
  const actor = await currentAccount();
  if (actor)
    await changeIdentity((s) => {
      activeActor(s, actor);
      s.users[actor.id]!.calendar = calendar;
      event(s, actor.id, "calendar_updated", actor.id);
    });
  (await cookies()).set(calendarCookie, calendar, {
    ...cookieOptions,
    maxAge: 31536000,
  });
}
