import type { Metadata } from "next";
import { connection } from "next/server";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tibeb Passport",
  description: "Meet the makers of Ethiopian handmade crafts and check who vouched for their work.",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  await connection();
  return <html lang="en"><body>{children}</body></html>;
}
