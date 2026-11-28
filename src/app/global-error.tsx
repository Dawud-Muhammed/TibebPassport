"use client";

import { useSyncExternalStore } from "react";
import { FailurePanel } from "@/components/failure-panel";
import { localeCookie, parseLocale, translator, type Locale } from "@/lib/i18n";

function readLocale() {
  try {
    const preference = document.cookie
      .split("; ")
      .find((entry) => entry.startsWith(localeCookie + "="))
      ?.split("=")[1];
    return parseLocale(preference);
  } catch {
    return "en" as const;
  }
}

const subscribe = () => () => undefined;
const serverLocale = (): Locale => "en";

export default function GlobalError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const locale = useSyncExternalStore(subscribe, readLocale, serverLocale);
  const { t } = translator(locale);
  return (
    <html lang={locale}>
      <head>
        <title>
          {t("Page unavailable · Tibeb Passport", "ገጹ አልተገኘም · ጥበብ ፓስፖርት")}
        </title>
        <meta name="robots" content="noindex" />
      </head>
      <body>
        <FailurePanel locale={locale} retry={retry} />
      </body>
    </html>
  );
}
