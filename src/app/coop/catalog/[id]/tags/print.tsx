"use client";
import { Button } from "@/components/ui";
export function PrintTags({ label }: { label: string }) {
  return <Button onClick={() => window.print()}>{label}</Button>;
}
