import type { ReactNode } from "react";
import { requireConsolePage } from "@/lib/domain/console";
import { DemoBanner } from "@/components/coop-status";
import { getT } from "@/lib/i18n/server";

export default async function ProtectedItems({
  children,
}: {
  children: ReactNode;
}) {
  const [{ open }, { locale, t }] = await Promise.all([
    requireConsolePage(),
    getT(),
  ]);
  return (
    <>
      {open && (
        <aside
          className="coop-notice"
          aria-label={t("Console access", "የማኅበሩ መግቢያ")}
        >
          <DemoBanner locale={locale} />
        </aside>
      )}
      {children}
    </>
  );
}
