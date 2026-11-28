"use client";

import { FailurePanel } from "@/components/failure-panel";
import { useT } from "@/lib/i18n/client";

export default function PageError({
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  const { locale } = useT();
  return <FailurePanel locale={locale} retry={retry} />;
}
