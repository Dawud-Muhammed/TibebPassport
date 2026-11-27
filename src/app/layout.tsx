import { getServerEnv } from "@/lib/env";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Header, Footer } from "@/components/shell";
import { LocaleProvider } from "@/lib/i18n/client";
import { getT } from "@/lib/i18n/server";
import { fontVariables } from "./fonts";
import "./globals.css";
import "@/components/controls.css";
import "./shell.css";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return {
    metadataBase: new URL(getServerEnv().NEXT_PUBLIC_APP_URL),
    title: "Tibeb Passport",
    description: t("description"),
  };
}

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
