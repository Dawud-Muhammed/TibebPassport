import Link from "next/link";
import { honestClaims, translator } from "@/lib/i18n";
import type { Locale, MessageKey } from "@/lib/i18n";
import { LanguageToggle } from "@/lib/i18n/client";
import { NavLink } from "./nav-link";
import { NetworkBadge } from "./ui";
import { TibebBand } from "./tibeb-band";

const primary = [
  ["/scan", "scan"], ["/shop", "shop"], ["/coop", "cooperative"], ["/me", "passports"],
] as const satisfies ReadonlyArray<readonly [string, MessageKey]>;

function WeaveMark() {
  return <svg viewBox="0 0 48 48" width="38" height="38" fill="none" aria-hidden="true">
    <path d="m24 2 22 22-22 22L2 24Z" stroke="currentColor" strokeWidth="3"/>
    <path d="m24 9 15 15-15 15L9 24Zm0 8 7 7-7 7-7-7Z" stroke="currentColor" strokeWidth="3"/>
    <path d="M9 16h7V9m16 0v7h7m0 16h-7v7m-16 0v-7H9" stroke="currentColor" strokeWidth="2"/>
  </svg>;
}

export function Header({ locale }: { locale: Locale }) {
  const { t } = translator(locale);
  return <header className="site-header">
    <a className="skip-link" href="#main-content">{t("skip")}</a>
    <TibebBand seed="b23a2bd69a1f" size="hairline" />
    <div className="site-header-inner">
      <Link prefetch={false} href="/" className="brand-link">
        <WeaveMark />
        <span>Tibeb Passport</span><span className="brand-ethiopic" lang="am">ጥበብ</span><span className="tp-sr">{t("Home", "መነሻ")}</span>
      </Link>
      <nav aria-label={t("navigation")} className="desktop-nav">
        {primary.map(([href, key]) => <NavLink key={href} href={href}>{t(key)}</NavLink>)}
      </nav>
      <div className="shell-tools"><NetworkBadge locale={locale}/><LanguageToggle /></div>
    </div>
  </header>;
}

export function Footer({ locale }: { locale: Locale }) {
  const { t } = translator(locale);
  return <>
    <footer className="site-footer">
      <TibebBand seed="16140fd69a1f" size="edge" />
      <div className="site-footer-inner">
        <div className="footer-claims"><p lang={locale}>{honestClaims[locale]}</p></div>
        <nav aria-label={t("footerNavigation")}>
          <Link prefetch={false} href="/coop">{t("cooperative")}</Link><Link prefetch={false} href="/how-it-works">{t("how")}</Link>
          <Link prefetch={false} href="/demo">{t("Getting started", "ለመጀመር")}</Link>
          <Link prefetch={false} href="/about">{t("about")}</Link><Link prefetch={false} href="/me">{t("passports")}</Link>
        </nav>
      </div>
    </footer>
    <nav aria-label={t("quickNavigation")} className="mobile-tabs">
      <NavLink href="/scan">{t("scan")}</NavLink>
      <NavLink href="/shop">{t("shop")}</NavLink>
      <NavLink href="/me">{t("passports")}</NavLink>
    </nav>
  </>;
}
