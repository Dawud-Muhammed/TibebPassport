"use client";

import { lazy, Suspense, useState } from "react";
import { translator, type Locale } from "@/lib/i18n";
import { Button, Skeleton } from "./ui";

export type WalletSession = {
  address: string;
  signMessage?: (text: string) => Promise<string>;
  sign: (
    transaction: string,
  ) => Promise<{ signature: string; transaction?: string }>;
};

export type WalletChooserProps = {
  locale: Locale;
  onConnect: (address: string) => void;
  onSession?: (wallet: WalletSession) => void;
};

const WalletList = lazy(() => import("./wallet-standard"));

export function WalletChooser(props: WalletChooserProps) {
  const [open, setOpen] = useState(false);
  const { t } = translator(props.locale);
  return open ? (
    <Suspense
      fallback={
        <Skeleton label={t("Finding wallets", "የገንዘብ ቦርሳዎችን በመፈለግ ላይ")} />
      }
    >
      <WalletList {...props} />
    </Suspense>
  ) : (
    <Button variant="secondary" onClick={() => setOpen(true)}>
      {t("Connect my wallet", "ቦርሳዬን አገናኝ")}
    </Button>
  );
}
