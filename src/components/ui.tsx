import type {
  AnchorHTMLAttributes,
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { controlsCopy, type ControlLocale } from "./controls-copy";

type Content = { children: ReactNode };
type Localized = { locale?: ControlLocale };
type Variant = { variant?: "primary" | "secondary" | "quiet" };

export function Button({
  variant = "primary",
  type = "button",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & Variant) {
  return (
    <button
      {...props}
      type={type}
      className={`tp-button tp-${variant} ${className}`}
    />
  );
}

export function LinkButton({
  variant = "primary",
  className = "",
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & Variant) {
  return <a {...props} className={`tp-button tp-${variant} ${className}`} />;
}

export function LabelCard({
  children,
  className = "",
}: Content & { className?: string }) {
  return <div className={`tp-label-card ${className}`}>{children}</div>;
}

type StampVariant = "verified" | "warning" | "failed" | "sample-data";

export function Stamp({
  variant,
  locale = "en",
}: Localized & { variant: StampVariant }) {
  const label = controlsCopy[locale][variant];
  return (
    <span
      lang={locale}
      role="img"
      aria-label={label}
      className={`tp-stamp tp-stamp-${variant}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 26 26"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.3"
      >
        <path d="m13 1.8 10.5 6v11l-10.5 5.9L2.5 18.8v-11Z" />
        {variant === "verified" && <path d="m7 13 4.2 4.1 7.7-8" />}
        {variant === "warning" && <path d="M13 7v7m0 2v2" />}
        {variant === "failed" && <path d="m9 9 8 8m0-8-8 8" />}
        {variant === "sample-data" && <path d="m7 13 6-5 6 5-6 5Z" />}
      </svg>
      {label}
    </span>
  );
}

export function StatusPill({
  children,
  tone = "neutral",
}: Content & { tone?: "neutral" | "success" | "warning" | "danger" }) {
  return <span className={`tp-pill tp-pill-${tone}`}>{children}</span>;
}

export function NetworkBadge({ locale = "en" }: Localized) {
  return (
    <span className="tp-network" lang={locale}>
      {controlsCopy[locale].network}
    </span>
  );
}

export function SampleDataBadge({ locale = "en" }: Localized) {
  return (
    <span className="tp-sample" lang={locale}>
      {controlsCopy[locale]["sample-data"]}
    </span>
  );
}

type FieldProps = { id: string; label: string; hint?: string; error?: string };

export function Field({
  id,
  label,
  hint,
  error,
  children,
}: FieldProps & Content) {
  return (
    <div className="tp-field">
      <label htmlFor={id}>{label}</label>
      {hint && (
        <span className="tp-hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {children}
      {error && (
        <span className="tp-field-error" role="alert" id={`${id}-error`}>
          {error}
        </span>
      )}
    </div>
  );
}

function fieldAttributes({ id, hint, error }: FieldProps) {
  const description = [hint && `${id}-hint`, error && `${id}-error`]
    .filter(Boolean)
    .join(" ");
  return {
    id,
    "aria-invalid": Boolean(error),
    "aria-describedby": description || undefined,
  };
}

export function Input({
  id,
  label,
  hint,
  error,
  ...input
}: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  const field = { id, label, hint, error };
  return (
    <Field {...field}>
      <input {...input} {...fieldAttributes(field)} />
    </Field>
  );
}
export function Textarea({
  id,
  label,
  hint,
  error,
  ...textarea
}: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const field = { id, label, hint, error };
  return (
    <Field {...field}>
      <textarea {...textarea} {...fieldAttributes(field)} />
    </Field>
  );
}
export function Select({
  id,
  label,
  hint,
  error,
  ...select
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const field = { id, label, hint, error };
  return (
    <Field {...field}>
      <select {...select} {...fieldAttributes(field)} />
    </Field>
  );
}

export function Stepper({
  steps,
  current,
}: {
  steps: readonly string[];
  current: number;
}) {
  return (
    <ol className="tp-stepper">
      {steps.map((step, index) => (
        <li
          key={step}
          aria-current={index === current ? "step" : undefined}
          data-done={index < current}
        >
          <span aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
          {step}
        </li>
      ))}
    </ol>
  );
}

export function Toast({ children }: Content) {
  return (
    <div className="tp-toast" role="status">
      {children}
    </div>
  );
}
export function Skeleton({ label }: { label: string }) {
  return (
    <span className="tp-skeleton" role="status">
      <span className="tp-sr">{label}</span>
    </span>
  );
}
export function EmptyState({ title, children }: Content & { title: string }) {
  return (
    <section className="tp-state">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function ErrorState({ title, children }: Content & { title: string }) {
  return (
    <section className="tp-state tp-state-error" role="alert">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
export function Disclosure({ title, children }: Content & { title: string }) {
  return (
    <details className="tp-disclosure">
      <summary>{title}</summary>
      <div>{children}</div>
    </details>
  );
}
