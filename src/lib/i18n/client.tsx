"use client";

import { createContext, useContext, useTransition } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { localeCookie, translator } from ".";
import type { Locale } from ".";

const LocaleContext = createContext<Locale>("en");

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext.Provider value={locale}>{children}</LocaleContext.Provider>;
}

export function useT() {
  return translator(useContext(LocaleContext));
}

export function LanguageToggle() {
  const router = useRouter();
  const { locale, t } = useT();
  const [pending, startTransition] = useTransition();

  function select(choice: Locale) {
    if (choice === locale) return;
    const secure = window.location.protocol === "https:" ? "; Secure" : "";
    document.cookie = `${localeCookie}=${choice}; Max-Age=31536000; Path=/; SameSite=Lax${secure}`;
    startTransition(() => router.refresh());
  }

  return <div className="language-toggle" role="group" aria-label={t("language")} aria-busy={pending}>
    <button type="button" lang="en" aria-label="EN · English" aria-pressed={locale === "en"} onClick={() => select("en")}>EN</button>
    <span aria-hidden="true">|</span>
    <button type="button" lang="am" aria-label="አማ · አማርኛ" aria-pressed={locale === "am"} onClick={() => select("am")}>አማ</button>
  </div>;
}
