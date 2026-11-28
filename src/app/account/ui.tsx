import type { ReactNode } from "react";
import Link from "next/link";
import type { translator } from "@/lib/i18n";
import type { Account, CooperativeApplication } from "@/lib/identity/model";
import "./identity.css";
type T = ReturnType<typeof translator>["t"];
export function IdentityPage({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: ReactNode;
}) {
  return (
    <main className="identity-page">
      <header className="identity-heading">
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
      </header>
      {children}
    </main>
  );
}
export function Section({
  title,
  children,
  id,
}: {
  title: string;
  children: ReactNode;
  id?: string;
}) {
  return (
    <section className="identity-panel" id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Field({
  label,
  name,
  type = "text",
  required = true,
  maxLength,
  defaultValue,
  autoComplete,
  accept,
  disabled,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  maxLength?: number;
  defaultValue?: string;
  autoComplete?: string;
  accept?: string;
  disabled?: boolean;
}) {
  return (
    <label className="identity-field">
      {label}
      <input
        type={type}
        name={name}
        required={required}
        maxLength={maxLength}
        defaultValue={defaultValue}
        autoComplete={autoComplete}
        accept={accept}
        disabled={disabled}
      />
    </label>
  );
}
export function AccountLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Link className="identity-link" href={href}>
      {children}
      <span aria-hidden="true">↗</span>
    </Link>
  );
}
export function statusName(s: CooperativeApplication["status"], t: T) {
  const labels = {
    applied: t("Applied", "ማመልከቻ ገብቷል"),
    under_review: t("Under review", "እየተገመገመ ነው"),
    visit_scheduled: t("Visit scheduled", "ጉብኝት ተቀጥሯል"),
    approved: t("Approved", "ጸድቋል"),
    rejected: t("Rejected", "ውድቅ ሆኗል"),
    suspended: t("Suspended", "ታግዷል"),
  };
  return labels[s];
}
export function roleName(role: Account["role"], t: T) {
  return {
    buyer: t("Buyer", "ገዢ"),
    cooperative_owner: t("Cooperative owner", "የማኅበር ባለቤት"),
    cooperative_staff: t("Cooperative staff", "የማኅበር ሠራተኛ"),
    verifier: t("Tibeb verifier", "የጥበብ አረጋጋጭ"),
    admin: t("Tibeb administrator", "የጥበብ አስተዳዳሪ"),
    support: t("Support", "ድጋፍ"),
  }[role];
}
export function levelName(
  level: CooperativeApplication["verifiedLevel"],
  t: T,
) {
  return level === "field_verified"
    ? t("Papers and workplace checked", "ሰነዶችና የሥራ ቦታ ተረጋግጠዋል")
    : t("Papers checked", "ሰነዶች ተረጋግጠዋል");
}
