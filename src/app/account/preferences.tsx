import type { translator } from "@/lib/i18n";
import { AccountForm } from "./form";
import { Section } from "./ui";
import type { pendingChallenge } from "@/lib/identity/session";

type T = ReturnType<typeof translator>["t"];
export function CalendarPreference({
  calendar,
  t,
}: {
  calendar: string;
  t: T;
}) {
  return (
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
}

export function ConfirmCode({
  pending,
  next,
  t,
}: {
  pending: NonNullable<Awaited<ReturnType<typeof pendingChallenge>>>;
  next: string | null;
  t: T;
}) {
  return (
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
}
