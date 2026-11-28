"use client";

import { useRouter } from "next/navigation";
import { WalletChooser } from "@/components/wallet-chooser";
import type { Locale } from "@/lib/i18n";

export function ConnectHoldingsWallet({ locale }: { locale: Locale }) {
  const router = useRouter();
  return (
    <WalletChooser
      locale={locale}
      onConnect={(address) =>
        router.push("/me?wallet=" + encodeURIComponent(address))
      }
    />
  );
}
