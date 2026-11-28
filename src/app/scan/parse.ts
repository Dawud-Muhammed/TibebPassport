import { addressSchema } from "@/lib/domain/schemas";

export function passportAddress(input: string, origin: string): string | null {
  const value = input.trim();
  if (!value || value.length > 2048) return null;
  if (addressSchema.safeParse(value).success) return value;
  try {
    const url = new URL(value);
    if (
      url.origin !== origin ||
      url.username ||
      url.password ||
      !["http:", "https:"].includes(url.protocol)
    )
      return null;
    const match = /^\/(?:p|tag)\/([1-9A-HJ-NP-Za-km-z]+)\/?$/.exec(url.pathname);
    return match?.[1] && addressSchema.safeParse(match[1]).success
      ? match[1]
      : null;
  } catch {
    return null;
  }
}
