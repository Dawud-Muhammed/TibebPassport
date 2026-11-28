import "server-only";
import { cookies } from "next/headers";
import type { Locale } from "./index";
export const calendarCookie = "tibeb-calendar";
export type Calendar = "gregory" | "ethiopic";
export function dateFormatter(locale: Locale, calendar: Calendar) {
  const options: Intl.DateTimeFormatOptions = {
    calendar,
    timeZone: "Africa/Addis_Ababa",
    dateStyle: "medium",
  };
  const lang = locale === "am" ? "am-ET" : "en-GB";
  const day = new Intl.DateTimeFormat(lang, options),
    clock = new Intl.DateTimeFormat(lang, { ...options, timeStyle: "short" });
  return (value: string | number | Date, withTime = false) =>
    (withTime ? clock : day).format(new Date(value));
}
export async function getCalendar(locale: Locale) {
  const calendar: Calendar =
    (await cookies()).get(calendarCookie)?.value === "ethiopic"
      ? "ethiopic"
      : "gregory";
  return { calendar, formatDate: dateFormatter(locale, calendar) };
}
