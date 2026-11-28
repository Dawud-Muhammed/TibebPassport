import { accountReturnPath } from "@/lib/identity/model";
import { myThreads } from "@/lib/identity/messages";
import { redirect } from "next/navigation";
import { getCalendar } from "@/lib/i18n/calendar";
import { getT } from "@/lib/i18n/server";
import { currentAccount, pendingChallenge } from "@/lib/identity/session";
import { signInAvailable } from "@/lib/identity/provider";
import { AccountForm } from "./form";
import { IdentityPage, Section, Field, AccountLink, roleName } from "./ui";
export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const [{ t, locale }, account, pending, query] = await Promise.all([
    getT(),
    currentAccount(),
    pendingChallenge(),
    searchParams,
  ]);
  const next = accountReturnPath(query.next);
  if (account && !pending && next) redirect(next);
  const { calendar } = await getCalendar(locale);
  const calendarForm = (
    <details className="identity-panel">
      <summary>{t("Calendar preference", "የቀን አቆጣጠር ምርጫ")}</summary>
      <AccountForm
        task="calendar"
        button={t("Save calendar", "የቀን አቆጣጠር አስቀምጥ")}
      >
        <label className="identity-field">
          {t("Show dates using", "ቀኖችን የሚያሳየው")}
          <select name="calendar" defaultValue={calendar}>
            <option value="gregory">
              {t("Gregorian calendar", "የጎርጎርዮስ ዘመን")}
            </option>
            <option value="ethiopic">
              {t("Ethiopian calendar", "የኢትዮጵያ ዘመን")}
            </option>
          </select>
        </label>
      </AccountForm>
    </details>
  );
  const unread = account
    ? (await myThreads(account)).reduce((sum, thread) => sum + thread.unread, 0)
    : 0;
  const codeForm = pending && (
    <Section
      title={
        pending.kind === "second"
          ? t("Second sign-in check", "ሁለተኛ የመግቢያ ማረጋገጫ")
          : t("Enter your code", "ኮድዎን ያስገቡ")
      }
    >
      <p>
        {pending.channel === "email"
          ? t(
              "Open the email we sent you and enter the code below.",
              "የላክነውን ኢሜይል ይክፈቱና ኮዱን ያስገቡ።",
            )
          : t(
              "Open the text message we sent you and enter the code below.",
              "የላክነውን አጭር መልእክት ይክፈቱና ኮዱን ያስገቡ።",
            )}
      </p>
      <AccountForm task="check" button={t("Confirm code", "ኮዱን አረጋግጥ")}>
        {next && <input type="hidden" name="next" value={next} />}
        <label className="identity-field">
          {t("One-time code", "የአንድ ጊዜ ኮድ")}
          <input
            name="code"
            inputMode="numeric"
            pattern="[0-9]{4,10}"
            required
            maxLength={10}
            autoComplete="one-time-code"
          />
        </label>
      </AccountForm>
      <AccountForm
        task="cancel"
        secondary
        button={t("Start again", "እንደገና ጀምር")}
      />
    </Section>
  );
  if (!account)
    return (
      <IdentityPage
        title={t("Your account", "የእርስዎ መለያ")}
        intro={t(
          "Save your delivery addresses, follow orders and apply to sell your work.",
          "የመላኪያ አድራሻዎችን ያስቀምጡ፣ ትዕዛዞችን ይከታተሉ፣ ለመሸጥ ያመልክቱ።",
        )}
      >
        {codeForm || (
          <Section
            title={t("Sign in or create an account", "ይግቡ ወይም መለያ ይፍጠሩ")}
          >
            {signInAvailable() ? (
              <>
                <p>
                  {t(
                    "Enter your phone number or email. We’ll send you a sign-in code. Your first code creates your account.",
                    "ስልክዎን ወይም ኢሜይልዎን ያስገቡ። የመግቢያ ኮድ እንልካለን። በመጀመሪያው ኮድ መለያዎ ይፈጠራል።",
                  )}
                </p>
                <AccountForm task="login" button={t("Send my code", "ኮዴን ላክ")}>
                  <Field
                    name="contact"
                    label={t("Phone number or email", "ስልክ ወይም ኢሜይል")}
                    autoComplete="username"
                    maxLength={254}
                  />
                </AccountForm>
              </>
            ) : (
              <p role="status">
                {t(
                  "Sign-in codes are currently unavailable. You can still browse crafts and check their passports.",
                  "የመግቢያ ኮዶች ለጊዜው አይገኙም። የእጅ ሥራዎችንና ፓስፖርቶቻቸውን መመልከት ይችላሉ።",
                )}
              </p>
            )}
          </Section>
        )}
        {calendarForm}
        <div className="identity-links">
          <AccountLink href="/shop">
            {t("Browse crafts", "ሥራዎችን ይመልከቱ")}
          </AccountLink>
          <AccountLink href="/privacy">{t("Privacy", "ግላዊነት")}</AccountLink>
        </div>
      </IdentityPage>
    );
  return (
    <IdentityPage
      title={account.displayName || t("Your account", "የእርስዎ መለያ")}
      intro={roleName(account.role, t)}
    >
      <nav
        className="identity-links"
        aria-label={t("Account pages", "የመለያ ገጾች")}
      >
        <AccountLink href="/orders">{t("My orders", "ትዕዛዞቼ")}</AccountLink>
        <AccountLink href="/messages">
          {t("Order messages", "የትዕዛዝ መልእክቶች")}
          {unread > 0 ? " · " + unread + " " + t("unread", "ያልተነበቡ") : ""}
        </AccountLink>
        <AccountLink href="/saved">
          {t("Saved crafts", "ያስቀመጥኳቸው ሥራዎች")}
        </AccountLink>
        <AccountLink href="/me">{t("My passports", "ፓስፖርቶቼ")}</AccountLink>
        <AccountLink href="/apply">
          {t("Cooperative application", "የማኅበር ማመልከቻ")}
        </AccountLink>
        <AccountLink href="/privacy">{t("Privacy", "ግላዊነት")}</AccountLink>
        {["verifier", "admin"].includes(account.role) && (
          <AccountLink href="/admin">
            {t("Review desk", "የግምገማ ገጽ")}
          </AccountLink>
        )}
        {["support", "verifier"].includes(account.role) && (
          <AccountLink href="/admin/community">
            {t("Review reports and feedback", "ሪፖርቶችንና አስተያየቶችን ገምግም")}
          </AccountLink>
        )}
        {account.cooperativeId && (
          <AccountLink href="/coop/catalog">
            {t("Manage crafts", "ሥራዎችን ያስተዳድሩ")}
          </AccountLink>
        )}
      </nav>
      {calendarForm}
      {codeForm}
      <div className="identity-grid">
        <Section title={t("Profile", "የመለያ መረጃ")}>
          <AccountForm task="profile" button={t("Save profile", "መረጃውን አስቀምጥ")}>
            <Field
              name="displayName"
              label={t("Name", "ስም")}
              autoComplete="name"
              maxLength={80}
              defaultValue={account.displayName}
            />
            <label className="identity-field">
              {t("Preferred language", "የሚመርጡት ቋንቋ")}
              <select name="language" defaultValue={account.language}>
                <option value="en">English</option>
                <option value="am">አማርኛ</option>
              </select>
            </label>
          </AccountForm>
        </Section>
        <Section title={t("Sign-in details", "የመግቢያ መረጃ")}>
          <p>{account.email}</p>
          <p>{account.phone}</p>
          {(!account.email || !account.phone) && !pending && (
            <AccountForm
              task="link"
              button={t("Send verification code", "የማረጋገጫ ኮድ ላክ")}
            >
              <Field
                name="contact"
                type={account.email ? "tel" : "email"}
                label={
                  account.email
                    ? t("Add a phone number", "ስልክ ያክሉ")
                    : t("Add an email address", "ኢሜይል ያክሉ")
                }
                maxLength={254}
              />
            </AccountForm>
          )}
          <AccountForm task="logout" secondary button={t("Sign out", "ውጣ")} />
        </Section>
      </div>
      <Section title={t("Delivery addresses", "የመላኪያ አድራሻዎች")}>
        {!account.addresses.length && (
          <p>
            {t("You haven’t saved any addresses yet.", "አድራሻ እስካሁን አላስቀመጡም።")}
          </p>
        )}
        {account.addresses.map((a) => (
          <div key={a.id} className="identity-record">
            <h3>{a.label}</h3>
            <address className="identity-address">
              {[
                a.recipient,
                a.line,
                [a.city, a.region, a.country].join(", "),
                a.phone,
              ].join("\n")}
            </address>
            <AccountForm
              secondary
              task="removeAddress"
              button={t("Remove address", "አድራሻውን አስወግድ")}
            >
              <input type="hidden" name="id" value={a.id} />
            </AccountForm>
          </div>
        ))}
        <details>
          <summary>{t("Add a delivery address", "የመላኪያ አድራሻ ያክሉ")}</summary>
          <AccountForm
            task="address"
            button={t("Save address", "አድራሻውን አስቀምጥ")}
          >
            <div className="identity-grid">
              <Field
                name="label"
                label={t("Address name (home or work)", "የአድራሻ ስም (ቤት ወይም ሥራ)")}
                maxLength={45}
              />
              <Field
                name="recipient"
                label={t("Recipient name", "የተቀባይ ስም")}
                maxLength={80}
                autoComplete="shipping name"
              />
              <Field
                name="line"
                label={t(
                  "Street, building or landmark",
                  "መንገድ፣ ሕንፃ ወይም አቅጣጫ ጠቋሚ",
                )}
                maxLength={220}
                autoComplete="shipping street-address"
              />
              <Field
                name="city"
                label={t("Town or city", "ከተማ")}
                maxLength={80}
                autoComplete="shipping address-level2"
              />
              <Field
                name="region"
                label={t("Region", "ክልል")}
                maxLength={80}
                autoComplete="shipping address-level1"
              />
              <Field
                name="country"
                label={t("Country", "አገር")}
                maxLength={80}
                autoComplete="shipping country-name"
              />
              <Field
                name="phone"
                type="tel"
                label={t("Delivery phone", "የተቀባይ ስልክ")}
                maxLength={22}
                autoComplete="shipping tel"
              />
            </div>
          </AccountForm>
        </details>
      </Section>
      {account.role === "cooperative_owner" && (
        <Section title={t("Cooperative staff", "የማኅበር ሠራተኞች")}>
          <p>
            {t(
              "Use the email or phone on the member’s Tibeb account. They must confirm both before joining.",
              "በአባሉ የጥበብ መለያ ላይ ያለውን ስልክ ወይም ኢሜይል ይጠቀሙ። ከመቀላቀላቸው በፊት ሁለቱንም ያረጋግጡ።",
            )}
          </p>
          <AccountForm
            task="role"
            button={t("Update staff access", "የሠራተኛ ፈቃድ ቀይር")}
          >
            <Field
              name="contact"
              label={t("Member email or phone", "የአባሉ ኢሜይል ወይም ስልክ")}
            />
            <label className="identity-field">
              {t("Access", "ፈቃድ")}
              <select name="role">
                <option value="cooperative_staff">
                  {t("Add staff member", "ሠራተኛ ጨምር")}
                </option>
                <option value="buyer">
                  {t("Remove staff access", "የሠራተኛ ፈቃድ አስወግድ")}
                </option>
              </select>
            </label>
          </AccountForm>
        </Section>
      )}
    </IdentityPage>
  );
}
