"use client";
import { Button } from "@/components/ui";
export default function PrintInvoice({ label }: { label: string }) {
  return <Button onClick={() => window.print()}>{label}</Button>;
}
