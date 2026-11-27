import "server-only";
import { cookies } from "next/headers";
import { localeCookie, parseLocale, translator } from ".";

export async function getT() {
  const preference = (await cookies()).get(localeCookie)?.value;
  return translator(parseLocale(preference));
}
