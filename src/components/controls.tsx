"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { controlsCopy, type ControlLocale } from "./controls-copy";
import { Button } from "./ui";

export function ProofDrawer({
  title,
  trigger,
  children,
  locale = "en",
}: {
  title: string;
  trigger?: string;
  children: ReactNode;
  locale?: ControlLocale;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const copy = controlsCopy[locale];
  return (
    <>
      <Button
        variant="quiet"
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={() => dialog.current?.showModal()}
      >
        {trigger ?? copy.proof}
      </Button>
      <dialog
        ref={dialog}
        id={id}
        className="tp-drawer"
        aria-labelledby={`${id}-title`}
      >
        <div className="tp-drawer-heading">
          <h2 id={`${id}-title`}>{title}</h2>
          <form method="dialog">
            <Button type="submit" variant="secondary">
              {copy.close}
            </Button>
          </form>
        </div>
        <div className="tp-drawer-content">{children}</div>
      </dialog>
    </>
  );
}

export function CopyField({
  value,
  label,
  locale = "en",
  display,
}: {
  value: string;
  label?: string;
  locale?: ControlLocale;
  display?: string;
}) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const [previous, setPrevious] = useState(value);
  if (previous !== value) {
    setPrevious(value);
    setState("idle");
  }
  const copy = controlsCopy[locale];
  async function copyValue() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      setState("failed");
    }
  }
  return (
    <div className="tp-copy">
      {label && <span className="tp-copy-label">{label}</span>}
      <div className="tp-copy-row">
        <code title={value}>
          {state === "failed" ? value : (display ?? value)}
        </code>
        <Button
          variant="quiet"
          onClick={() => {
            void copyValue();
          }}
        >
          {copy.copy}
        </Button>
      </div>
      <span role="status">
        {state === "copied"
          ? copy.copied
          : state === "failed"
            ? copy.copyFailed
            : ""}
      </span>
    </div>
  );
}

export function AddressChip({
  address,
  locale = "en",
}: {
  address: string;
  locale?: ControlLocale;
}) {
  const copy = controlsCopy[locale];
  const short =
    address.length > 13
      ? `${address.slice(0, 6)}…${address.slice(-5)}`
      : address;
  return (
    <div className="tp-address">
      <CopyField
        value={address}
        display={short}
        label={copy.address}
        locale={locale}
      />
      <a
        href={`https://explorer.solana.com/address/${encodeURIComponent(address)}?cluster=devnet`}
        target="_blank"
        rel="noopener noreferrer"
      >
        {copy.explorer}
      </a>
    </div>
  );
}
