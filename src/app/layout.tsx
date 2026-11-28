import { getPublicEnv } from "@/lib/env-public";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Header, Footer } from "@/components/shell";
import { LocaleProvider } from "@/lib/i18n/client";
import { getT } from "@/lib/i18n/server";
import { fontVariables } from "./fonts";
import "./globals.css";
import "@/components/controls.css";
import "./shell.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t, locale } = await getT();
  return {
    metadataBase: new URL(getPublicEnv().NEXT_PUBLIC_APP_URL),
    title: t(
      "Tibeb Passport · Ethiopian craft passports",
      "ጥበብ ፓስፖርት · የኢትዮጵያ የእጅ ሥራ ፓስፖርቶች",
    ),
    applicationName: "Tibeb Passport",
    openGraph: {
      siteName: "Tibeb Passport",
      type: "website",
      locale: locale === "am" ? "am_ET" : "en_US",
    },
    formatDetection: { telephone: false },
    description: t("description"),
  };
}

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#FAF7F1",
};

export default async function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  const { locale } = await getT();
  return (
    <html lang={locale} className={fontVariables}>
      <body>
        <LocaleProvider locale={locale}>
          <Header locale={locale} />
          <div id="main-content" tabIndex={-1}>
            {children}
          </div>
          <Footer locale={locale} />
        </LocaleProvider>
      </body>
    </html>
  );
}
