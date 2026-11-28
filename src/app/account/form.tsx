"use client";
import { useActionState, useId } from "react";
import type { ReactNode } from "react";
import { useT } from "@/lib/i18n/client";
import { submitIdentity } from "./actions";
export function AccountForm({
  task,
  button,
  children,
  secondary,
  disabled,
}: {
  task: string;
  button: string;
  children?: ReactNode;
  secondary?: boolean;
  disabled?: boolean;
}) {
  const { t } = useT(),
    [state, action, pending] = useActionState(submitIdentity, {
      message: "",
      error: false,
    }),
    id = useId();
  return (
    <form
      action={action}
      className="identity-form"
      aria-busy={pending}
      aria-describedby={state.message ? id : undefined}
    >
      <input type="hidden" name="task" value={task} />
      {children}
      <button
        className={secondary ? "identity-secondary" : "identity-button"}
        type="submit"
        disabled={pending || disabled}
      >
        {pending ? t("Please wait…", "እባክዎ ይጠብቁ…") : button}
      </button>
      {state.message && (
        <p
          className={state.error ? "identity-error" : "identity-notice"}
          id={id}
          role={state.error ? "alert" : "status"}
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
