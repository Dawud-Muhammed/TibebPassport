import { RegistryStatus } from "@/components/coop-registry";
import { getCalendar } from "@/lib/i18n/calendar";
import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { signInAvailable } from "@/lib/identity/provider";
import { demoAdminConfig } from "@/lib/identity/demo-config";
import { currentAccount } from "@/lib/identity/session";
import { documentsAvailable } from "@/lib/identity/files";
import {
  reviewDesk,
  reviewDetails,
  reviewTransitions,
} from "@/lib/identity/service";
import { AccountForm } from "../account/form";
import {
  IdentityPage,
  Section,
  Field,
  AccountLink,
  statusName,
  roleName,
  levelName,
} from "../account/ui";
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ application?: string }>;
}) {
  const [{ locale, t }, user, query] = await Promise.all([
    getT(),
    currentAccount(),
    searchParams,
  ]);
  if (!user || !["admin", "verifier"].includes(user.role)) {
    const demo = Boolean(demoAdminConfig());
    return (
      <IdentityPage title={t("Review desk", "የግምገማ ገጽ")}>
        <p>
          {t(
            "Sign in with a Tibeb reviewer account to open this page.",
            "ይህን ገጽ ለመክፈት በጥበብ ገምጋሚ መለያ ይግቡ።",
          )}
        </p>
        {demo && (
          <AccountLink href="/admin/login">
            {t("Demo administrator sign-in", "የሙከራ አስተዳዳሪ መግቢያ")}
          </AccountLink>
        )}
        {(user || !demo || signInAvailable()) && (
          <AccountLink href={user ? "/account" : "/account/login?next=/admin"}>
            {user ? t("Go to my account", "ወደ መለያዬ") : t("Log in", "ይግቡ")}
          </AccountLink>
        )}
      </IdentityPage>
    );
  }
  const { applications, audit, users } = await reviewDesk(user),
    app = applications.find((a) => a.id === query.application),
    admin = user.role === "admin";
  const { formatDate } = await getCalendar(locale);
  const details = app && documentsAvailable() ? reviewDetails(app, user) : null;
  const decisionNames = {
    review: t("Start review", "ግምገማ ጀምር"),
    schedule: t("Schedule visit", "ጉብኝት ቀጥር"),
    visit: t("Record field visit", "ጉብኝት መዝግብ"),
    approve: t("Approve cooperative", "ማኅበሩን አጽድቅ"),
    reject: t("Reject application", "ማመልከቻውን ውድቅ አድርግ"),
    suspend: t("Suspend cooperative", "ማኅበሩን አግድ"),
  };
  return (
    <IdentityPage title={t("Review desk", "የግምገማ ገጽ")}>
      <nav
        className="identity-links"
        aria-label={t("Review tools", "የግምገማ መሳሪያዎች")}
      >
        <AccountLink href="/coop/catalog">
          {t("Review crafts", "ሥራዎችን ይገምግሙ")}
        </AccountLink>
        {admin && (
          <>
            <AccountLink href="/admin/operations">
              {t("Commission and notifications", "ኮሚሽንና ማሳወቂያዎች")}
            </AccountLink>
            <AccountLink href="/admin/community">
              {t("Community and stories", "ማኅበረሰብና ታሪኮች")}
            </AccountLink>
            <AccountLink href="/orders">
              {t("Orders and payments", "ትዕዛዞችና ክፍያዎች")}
            </AccountLink>
          </>
        )}
      </nav>
      <Section title={t("Cooperative applications", "የማኅበር ማመልከቻዎች")}>
        {!applications.length && (
          <p>{t("No applications yet.", "እስካሁን ማመልከቻ የለም።")}</p>
        )}
        {applications.map((a) => (
          <div className="identity-record" key={a.id}>
            <Link href={"/admin?application=" + a.id + "#application"}>
              {a.name}
            </Link>
            <p>
              {a.region} · {statusName(a.status, t)}
              {a.reviewDue
                ? " · " + t("Annual review due", "ዓመታዊ ግምገማ ደርሷል")
                : ""}
            </p>
          </div>
        ))}
      </Section>
      {app && (
        <div id="application">
          <Section title={app.name}>
            <p className="identity-status">{statusName(app.status, t)}</p>
            <p>{app.region}</p>
            <RegistryStatus id={app.id} locale={locale} />
            {app.verifiedLevel && <p>{levelName(app.verifiedLevel, t)}</p>}
            {app.notes && <p>{app.notes}</p>}
            {app.recheckBy && (
              <p>
                {t("Review due", "የግምገማ ቀን")} · {formatDate(app.recheckBy)}
              </p>
            )}
            {app.duplicates.length > 0 && (
              <div className="identity-record">
                <h3>{t("Matching applications", "ተመሳሳይ ማመልከቻዎች")}</h3>
                {app.duplicates.map((d) => (
                  <p key={d.id}>
                    <Link href={"/admin?application=" + d.id + "#application"}>
                      {d.name}
                    </Link>{" "}
                    ·{" "}
                    {d.sameTax
                      ? t("Same tax number", "ተመሳሳይ የግብር ቁጥር")
                      : t("Same payout account", "ተመሳሳይ የክፍያ መለያ")}
                  </p>
                ))}
              </div>
            )}
            {details && (
              <details>
                <summary>
                  {t("Private papers and payout details", "የግል ሰነዶችና የክፍያ መረጃ")}
                </summary>
                <p>
                  {t("Tax number", "የግብር ቁጥር")} · {details.taxNumber}
                </p>
                <p>
                  {details.payoutBank} {details.payoutAccount}
                </p>
                <p>
                  <a href={"/api/identity/documents/" + app.papers}>
                    {t("Download registration papers", "የምዝገባ ሰነዶችን አውርድ")}
                  </a>
                </p>
                <p>
                  <a href={"/api/identity/documents/" + app.chairId}>
                    {t("Download chairperson ID", "የሊቀመንበሩን መታወቂያ አውርድ")}
                  </a>
                </p>
              </details>
            )}
            {app.visitDate && (
              <p>
                {t("Visit date", "የጉብኝት ቀን")} · {formatDate(app.visitDate)}
              </p>
            )}
            {app.visit && (
              <div>
                <h3>{t("Recorded field visit", "የተመዘገበ ጉብኝት")}</h3>
                <p>
                  {t(
                    "Makers, workplace and records checked",
                    "ሠሪዎች፣ የሥራ ቦታና ሰነዶች ተረጋግጠዋል",
                  )}
                </p>
                <p>{app.visit.notes}</p>
                <a href={"/api/identity/documents/" + app.visit.photo}>
                  {t("Download visit photo", "የጉብኝት ፎቶ አውርድ")}
                </a>
              </div>
            )}
            {(
              Object.keys(reviewTransitions) as Array<
                keyof typeof reviewTransitions
              >
            )
              .filter(
                (k) =>
                  (reviewTransitions[k] as readonly string[]).includes(
                    app.status,
                  ) &&
                  (admin || ["review", "schedule", "visit"].includes(k)) &&
                  (admin || app.status !== "approved") &&
                  (k !== "visit" || !app.visit),
              )
              .map((k) => (
                <details key={k}>
                  <summary>{decisionNames[k]}</summary>
                  <AccountForm
                    task="review"
                    button={decisionNames[k]}
                    secondary={k === "suspend" || k === "reject"}
                  >
                    <input type="hidden" name="id" value={app.id} />
                    <input type="hidden" name="decision" value={k} />
                    {k === "schedule" && (
                      <Field
                        name="visitDate"
                        type="date"
                        label={t("Visit date", "የጉብኝት ቀን")}
                      />
                    )}
                    {k === "approve" && app.duplicates.length > 0 && (
                      <label className="identity-check">
                        <input
                          type="checkbox"
                          name="duplicatesChecked"
                          required
                        />
                        {t(
                          "I reviewed the matching applications.",
                          "ተመሳሳይ ማመልከቻዎቹን ገምግሜአለሁ።",
                        )}
                      </label>
                    )}
                    {k === "approve" && (
                      <label className="identity-check">
                        <input type="checkbox" name="papersChecked" required />
                        {t(
                          "I checked the registration papers and the chairperson’s ID.",
                          "የምዝገባ ሰነዶችንና የሊቀመንበሩን መታወቂያ አረጋግጫለሁ።",
                        )}
                      </label>
                    )}
                    {k === "visit" && (
                      <>
                        {[
                          [
                            "makersSeen",
                            t("I met the makers.", "ሠሪዎቹን አግኝቻለሁ።"),
                          ],
                          [
                            "workplaceSeen",
                            t(
                              "I inspected the workplace.",
                              "የሥራ ቦታውን ተመልክቻለሁ።",
                            ),
                          ],
                          [
                            "recordsSeen",
                            t(
                              "I checked the cooperative’s records.",
                              "የማኅበሩን መዝገቦች አረጋግጫለሁ።",
                            ),
                          ],
                        ].map(([name, label]) => (
                          <label className="identity-check" key={name}>
                            <input type="checkbox" name={name} required />
                            {label}
                          </label>
                        ))}
                        <Field
                          name="photo"
                          type="file"
                          accept="image/jpeg,image/png"
                          label={t(
                            "Workplace photo (JPG or PNG, up to 300 KB)",
                            "የሥራ ቦታ ፎቶ (JPG ወይም PNG፣ እስከ 300 ኪባ)",
                          )}
                        />
                      </>
                    )}
                    <label className="identity-field">
                      {k === "visit"
                        ? t("Field notes", "የጉብኝት ማስታወሻ")
                        : t("Message to the cooperative", "ለማኅበሩ መልእክት")}
                      <textarea
                        name="notes"
                        maxLength={500}
                        rows={2}
                        required={["visit", "suspend", "reject"].includes(k)}
                      />
                    </label>
                  </AccountForm>
                </details>
              ))}
          </Section>
        </div>
      )}
      {admin && (
        <>
          <Section title={t("Account access", "የመለያ ፈቃድ")}>
            <details>
              <summary>{t("Manage roles", "ሚናዎችን አስተዳድር")}</summary>
              <AccountForm
                task="role"
                button={t("Change account role", "የመለያ ሚና ቀይር")}
              >
                <Field
                  name="contact"
                  label={t("Account email or phone", "የመለያ ኢሜይል ወይም ስልክ")}
                />
                <label className="identity-field">
                  {t("Role", "ሚና")}
                  <select name="role">
                    {(["buyer", "verifier", "support", "admin"] as const).map(
                      (r) => (
                        <option key={r} value={r}>
                          {roleName(r, t)}
                        </option>
                      ),
                    )}
                  </select>
                </label>
              </AccountForm>
              {users.map((u) => (
                <p key={u.id}>
                  {u.displayName || u.email || u.phone} · {roleName(u.role, t)}
                </p>
              ))}
            </details>
          </Section>
          <Section title={t("Recent account activity", "የቅርብ ጊዜ የመለያ እንቅስቃሴ")}>
            <details>
              <summary>
                {t("View the last 100 events", "የመጨረሻዎቹን 100 ድርጊቶች ተመልከት")}
              </summary>
              {audit.map((a) => (
                <div key={a.id} className="identity-record">
                  <strong>{a.action.replaceAll("_", " ")}</strong>
                  <p>
                    {formatDate(a.at, true)} ·{" "}
                    {users.find((u) => u.id === a.actor)?.displayName ||
                      a.actor}
                  </p>
                  <code>{a.target}</code>
                </div>
              ))}
            </details>
          </Section>
        </>
      )}
    </IdentityPage>
  );
}
