import { getCalendar } from "@/lib/i18n/calendar";
import { getT } from "@/lib/i18n/server";
import { currentAccount } from "@/lib/identity/session";
import { accountEntryPath } from "@/lib/identity/model";
import { myApplications } from "@/lib/identity/service";
import { documentsAvailable } from "@/lib/identity/files";
import { AccountForm } from "../account/form";
import {
  IdentityPage,
  Section,
  Field,
  AccountLink,
  statusName,
  levelName,
} from "../account/ui";
export default async function ApplyPage() {
  const [{ locale, t }, user] = await Promise.all([getT(), currentAccount()]);
  const { formatDate } = await getCalendar(locale);
  const applications = user ? await myApplications(user) : [],
    active = applications.some((a) => a.status !== "rejected");
  return (
    <IdentityPage
      title={t("Sell with your cooperative", "ከማኅበርዎ ጋር ይሽጡ")}
      intro={t(
        "Tell us about your cooperative. Tibeb reviews your papers before you can list crafts for sale.",
        "ስለማኅበርዎ ይንገሩን። ሥራዎችን ለሽያጭ ከማቅረብዎ በፊት ጥበብ ሰነዶችዎን ይገመግማል።",
      )}
    >
      {applications.map((a) => (
        <Section title={a.name} key={a.id}>
          <p className="identity-status">{statusName(a.status, t)}</p>
          <p>{a.region}</p>
          {a.notes && <p>{a.notes}</p>}
          {a.visitDate && (
            <p>
              {t("Visit date", "የጉብኝት ቀን")} · {formatDate(a.visitDate)}
            </p>
          )}
          {a.verifiedLevel && <p>{levelName(a.verifiedLevel, t)}</p>}
          {a.recheckBy && (
            <p>
              {t("Next review due", "የሚቀጥለው ግምገማ")} · {formatDate(a.recheckBy)}
            </p>
          )}
          {a.status === "approved" && user?.cooperativeId && (
            <AccountLink href="/coop/catalog">
              {t("Manage crafts", "ሥራዎችን ያስተዳድሩ")}
            </AccountLink>
          )}
        </Section>
      ))}
      {!active && (
        <Section title={t("Cooperative application", "የማኅበር ማመልከቻ")}>
          {!user || !user.phone || !user.email ? (
            <>
              <p>
                {user
                  ? t(
                      "Confirm both your email and phone in your account before applying.",
                      "ከማመልከትዎ በፊት በመለያዎ ውስጥ ስልክዎንና ኢሜይልዎን ያረጋግጡ።",
                    )
                  : t(
                      "Sign in to keep your application and documents private.",
                      "ማመልከቻዎንና ሰነዶችዎን በግል ለማቆየት ይግቡ።",
                    )}
              </p>
              {user ? (
                <AccountLink href="/account#sign-in-details">
                  {t("Verify contact details", "አድራሻዎችን ያረጋግጡ")}
                </AccountLink>
              ) : (
                <div className="identity-links">
                  <AccountLink href={accountEntryPath("register", "/apply")}>
                    {t("Create account", "መለያ ይፍጠሩ")}
                  </AccountLink>
                  <AccountLink href={accountEntryPath("login", "/apply")}>
                    {t("Sign in", "ይግቡ")}
                  </AccountLink>
                </div>
              )}
            </>
          ) : user.role !== "buyer" ? (
            <p>
              {t(
                "Applications must come from a buyer account representing a cooperative.",
                "ማመልከቻው ማኅበሩን በሚወክል የገዢ መለያ መቅረብ አለበት።",
              )}
            </p>
          ) : !documentsAvailable() ? (
            <p>
              {t(
                "Private applications are currently unavailable. Please come back later.",
                "የግል ማመልከቻዎች ለጊዜው አይገኙም። ቆይተው ይሞክሩ።",
              )}
            </p>
          ) : (
            <AccountForm
              task="apply"
              button={t("Submit application", "ማመልከቻውን ላክ")}
            >
              <div className="identity-grid">
                <Field
                  name="name"
                  label={t("Registered cooperative name", "የማኅበሩ የተመዘገበ ስም")}
                  maxLength={120}
                />
                <Field
                  name="region"
                  label={t("Region", "ክልል")}
                  maxLength={100}
                />
                <Field
                  name="taxNumber"
                  label={t("Tax identification number", "የግብር ከፋይ መለያ ቁጥር")}
                  maxLength={60}
                />
                <Field
                  name="payoutBank"
                  label={t(
                    "Payout bank or payment provider",
                    "የክፍያ ባንክ ወይም አቅራቢ",
                  )}
                  maxLength={100}
                />
                <Field
                  name="payoutAccount"
                  label={t(
                    "Cooperative payout account number",
                    "የማኅበሩ የክፍያ መለያ ቁጥር",
                  )}
                  maxLength={110}
                />
              </div>
              <p>
                {t(
                  "Upload one JPG, PNG or PDF for each document, up to 300 KB each. Only you and authorized reviewers can access them.",
                  "ለእያንዳንዱ ሰነድ እስከ 300 ኪባ JPG፣ PNG ወይም PDF ይጫኑ። ማየት የሚችሉት እርስዎና ፈቃድ ያላቸው ገምጋሚዎች ብቻ ናቸው።",
                )}
              </p>
              <Field
                name="papers"
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                label={t("Registration papers", "የምዝገባ ሰነዶች")}
              />
              <Field
                name="chairId"
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                label={t("Chairperson’s ID", "የሊቀመንበሩ መታወቂያ")}
              />
              <label className="identity-check">
                <input type="checkbox" name="consent" required />
                {t(
                  "I am authorized to share these documents with Tibeb for this review.",
                  "እነዚህን ሰነዶች ለዚህ ግምገማ ለጥበብ የመስጠት ፈቃድ አለኝ።",
                )}
              </label>
            </AccountForm>
          )}
        </Section>
      )}
    </IdentityPage>
  );
}
