import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DocumentImage } from "@/components/document-image";
import { getCalendar } from "@/lib/i18n/calendar";
import { getT } from "@/lib/i18n/server";
import { accountEntryPath, accountReturnPath } from "@/lib/identity/model";
import { demoAdminConfig } from "@/lib/identity/demo-config";
import { signInAvailable } from "@/lib/identity/provider";
import { currentAccount, pendingChallenge } from "@/lib/identity/session";
import { AccountForm } from "../form";
import { CalendarPreference, ConfirmCode } from "../preferences";
import { Field } from "../ui";

export default async function AccountEntry({
  params,
  searchParams,
}: {
  params: Promise<{ mode: string }>;
  searchParams: Promise<{ next?: string; first?: string }>;
}) {
  const [{ mode }, query, { t, locale }, user, pending] = await Promise.all([
    params,
    searchParams,
    getT(),
    currentAccount(),
    pendingChallenge(),
  ]);
  if (mode !== "login" && mode !== "register") notFound();
  const next = accountReturnPath(query.next);
  if (user) redirect(next || "/account");
  const registering = (pending?.intent || mode) === "register";
  const available = signInAvailable();
  const demoAdminAvailable = !!demoAdminConfig();
  if (!available && demoAdminAvailable && mode === "login" && next === "/admin")
    redirect("/admin/login");
  const { calendar } = await getCalendar(locale);
  const signIn = t("Sign in", "ይግቡ");
  const create = t("Create account", "መለያ ይፍጠሩ");
  return (
    <main className="account-entry">
      <div className="account-spread">
        <div className="account-sheet">
          <h1>{registering ? create : signIn}</h1>
          {demoAdminAvailable && !available && !pending ? (
            <>
              <p className="account-intro">
                {t(
                  "Browse crafts and read their passports as a guest. Customer accounts are closed for this demo.",
                  "እንደ እንግዳ የእጅ ሥራዎችን ይመልከቱ፣ ፓስፖርቶቻቸውንም ያንብቡ። በሙከራው ጊዜ የደንበኛ መለያዎች ዝግ ናቸው።",
                )}
              </p>
              <p className="account-switch">
                <Link href="/shop">{t("Browse crafts", "ሥራዎችን ይመልከቱ")}</Link>
              </p>
            </>
          ) : pending ? (
            <ConfirmCode pending={pending} next={next} t={t} />
          ) : (
            <>
              <p className="account-intro">
                {registering
                  ? t(
                      "Save the crafts you love and follow your orders.",
                      "የወደዷቸውን የእጅ ሥራዎች ያስቀምጡ፣ ትዕዛዞችዎንም ይከታተሉ።",
                    )
                  : t(
                      "Enter your phone number or email. We’ll send you a sign-in code.",
                      "ስልክዎን ወይም ኢሜይልዎን ያስገቡ። የመግቢያ ኮድ እንልካለን።",
                    )}
              </p>
              {registering && query.first === "1" && (
                <p className="account-callout" role="status">
                  {t(
                    "This is your first visit with that contact. Create your account below.",
                    "በዚህ አድራሻ ለመጀመሪያ ጊዜ እየገቡ ነው። ከታች መለያዎን ይፍጠሩ።",
                  )}
                </p>
              )}
              {!available && (
                <p className="account-callout" role="status">
                  {t(
                    "We can’t send codes right now. Please try again later.",
                    "አሁን ኮድ መላክ አንችልም። እባክዎ ቆይተው ይሞክሩ።",
                  )}{" "}
                  <Link href="/shop">{t("Browse crafts", "ሥራዎችን ይመልከቱ")}</Link>
                </p>
              )}
              <AccountForm
                key={mode}
                task={mode}
                disabled={!available}
                button={
                  registering
                    ? t("Send verification code", "የማረጋገጫ ኮድ ላክ")
                    : t("Send sign-in code", "የመግቢያ ኮድ ላክ")
                }
              >
                {registering && (
                  <Field
                    name="displayName"
                    label={t("Your name", "ስምዎ")}
                    autoComplete="name"
                    maxLength={80}
                    disabled={!available}
                  />
                )}
                <Field
                  name="contact"
                  label={t("Phone number or email", "ስልክ ወይም ኢሜይል")}
                  autoComplete="username"
                  maxLength={254}
                  disabled={!available}
                />
                {registering && (
                  <p className="account-field-note">
                    {t(
                      "We’ll send a one-time code to confirm it.",
                      "ለማረጋገጥ የአንድ ጊዜ ኮድ እንልካለን።",
                    )}
                  </p>
                )}
              </AccountForm>
              <p className="account-switch">
                {registering
                  ? t("Already have an account?", "መለያ አለዎት?")
                  : t("New to Tibeb?", "ለጥበብ አዲስ ነዎት?")}{" "}
                <Link
                  href={accountEntryPath(
                    registering ? "login" : "register",
                    next,
                  )}
                >
                  {registering ? signIn : create}
                </Link>
              </p>
            </>
          )}
          {demoAdminAvailable && !pending && (
            <p className="account-switch">
              <Link href="/admin/login">
                {t("Demo administrator sign-in", "የሙከራ አስተዳዳሪ መግቢያ")}
              </Link>
            </p>
          )}
        </div>
        <aside className="account-workshop">
          <DocumentImage
            src="/demo/workshop-studio.webp"
            alt={t("A miniature weaving workshop", "የሽመና አውደ ሥራ ሞዴል")}
            width={780}
            height={520}
          />
          <Link href="/apply">
            {t("Register your cooperative", "ማኅበርዎን ይመዝግቡ")}{" "}
            <span aria-hidden="true">↗</span>
          </Link>
        </aside>
      </div>
      <div className="account-preferences">
        <CalendarPreference calendar={calendar} t={t} />
        <Link href="/privacy">{t("Privacy", "ግላዊነት")}</Link>
      </div>
    </main>
  );
}
