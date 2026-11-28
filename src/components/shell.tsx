import Link from "next/link";
import { demoAdminConfig } from "@/lib/identity/demo-config";
import { signInAvailable } from "@/lib/identity/provider";
import { currentAccount } from "@/lib/identity/session";
import { honestClaims, translator, type Locale } from "@/lib/i18n";
import { LanguageToggle } from "@/lib/i18n/client";
import { NavLink } from "./nav-link";
import { TibebBand } from "./tibeb-band";

function WeaveMark() {
  return (
    <svg
      viewBox="0 0 48 48"
      width="38"
      height="38"
      fill="none"
      aria-hidden="true"
    >
      <path d="m24 2 22 22-22 22L2 24Z" stroke="currentColor" strokeWidth="3" />
      <path
        d="m24 9 15 15-15 15L9 24Zm0 8 7 7-7 7-7-7Z"
        stroke="currentColor"
        strokeWidth="3"
      />
      <path
        d="M9 16h7V9m16 0v7h7m0 16h-7v7m-16 0v-7H9"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  );
}

export async function Header({ locale }: { locale: Locale }) {
  const { t } = translator(locale);
  const account = await currentAccount().catch(() => undefined);
  const guestDemo =
    account === null && !signInAvailable() && !!demoAdminConfig();
  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">
        {t("skip")}
      </a>
      <div className="site-header-inner">
        <Link prefetch={false} href="/" className="brand-link">
          <WeaveMark />
          <span>Tibeb Passport</span>
          <span className="tp-sr">{t("Home", "መነሻ")}</span>
        </Link>
        <nav aria-label={t("navigation")} className="desktop-nav">
          <NavLink href="/shop">{t("shop")}</NavLink>
          <NavLink href="/stories">{t("Stories", "ታሪኮች")}</NavLink>
          <NavLink href="/scan">{t("scan")}</NavLink>
          <NavLink href="/coop">{t("cooperative")}</NavLink>
        </nav>
        <div className="shell-tools">
          <LanguageToggle />
          <div className="shell-session">
            {account === null ? (
              <>
                <Link
                  prefetch={false}
                  href={guestDemo ? "/admin/login" : "/account/login"}
                >
                  {guestDemo
                    ? t("Admin login", "የአስተዳዳሪ መግቢያ")
                    : t("Log in", "ይግቡ")}
                </Link>
                <Link
                  prefetch={false}
                  className="shell-register"
                  href={guestDemo ? "/demo" : "/account/register"}
                >
                  {guestDemo
                    ? t("Try the demo", "ሙከራውን ይጀምሩ")
                    : t("Register", "ይመዝገቡ")}
                </Link>
              </>
            ) : (
              <Link prefetch={false} href="/account">
                {t("My account", "መለያዬ")}
              </Link>
            )}
          </div>
          <a
            href="/cart"
            className="shell-cart"
            aria-label={t("Cart", "የግዢ ቅርጫት")}
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              width="23"
              height="23"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <path d="M4 8h16l-1 13H5L4 8Zm4 1V6a4 4 0 0 1 8 0v3" />
            </svg>
          </a>
          <details className="shell-menu">
            <summary>{t("Menu", "ምናሌ")}</summary>
            <nav aria-label={t("Account and more", "መለያና ሌሎች")}>
              {account?.role === "admin" && (
                <a href="/admin">{t("Admin desk", "የአስተዳዳሪ ገጽ")}</a>
              )}
              <a href="/orders">{t("My orders", "ትዕዛዞቼ")}</a>
              <a href="/saved">{t("Saved crafts", "የተቀመጡ ዕቃዎች")}</a>
              <a href="/me">{t("passports")}</a>
              <a href="/stories">{t("Stories", "ታሪኮች")}</a>
              <a href="/coop">{t("cooperative")}</a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

export function Footer({ locale }: { locale: Locale }) {
  const { t } = translator(locale);
  return (
    <>
      <footer className="site-footer">
        <TibebBand seed="16140fd69a1f" size="edge" />
        <div className="site-footer-inner">
          <div className="footer-claims">
            <strong>Tibeb Passport</strong>
            <p lang={locale}>{honestClaims[locale]}</p>
          </div>
          <nav aria-label={t("footerNavigation")}>
            <Link prefetch={false} href="/apply">
              {t("Join as a cooperative", "ማኅበር ይመዝግቡ")}
            </Link>
            <Link prefetch={false} href="/how-it-works">
              {t("how")}
            </Link>
            <Link prefetch={false} href="/demo">
              {t("Getting started", "ለመጀመር")}
            </Link>
            <Link prefetch={false} href="/about">
              {t("about")}
            </Link>
            <Link prefetch={false} href="/privacy">
              {t("Privacy", "ግላዊነት")}
            </Link>
            <Link prefetch={false} href="/me">
              {t("passports")}
            </Link>
          </nav>
        </div>
      </footer>
      <nav aria-label={t("quickNavigation")} className="mobile-tabs">
        <NavLink href="/shop">{t("shop")}</NavLink>
        <NavLink href="/scan">{t("scan")}</NavLink>
        <NavLink href="/account">{t("My account", "መለያዬ")}</NavLink>
      </nav>
    </>
  );
}
