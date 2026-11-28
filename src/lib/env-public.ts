import { z } from "zod";

export const publicSchema = z.object({
  NEXT_PUBLIC_APP_URL: z
    .url({ protocol: /^https?$/ })
    .refine((value) => {
      const url = new URL(value);
      return (
        url.pathname === "/" &&
        !url.search &&
        !url.hash &&
        !url.username &&
        !url.password
      );
    }, "Use an absolute origin without a path, credentials or query string.")
    .transform((value) => new URL(value).origin)
    .default("http://localhost:3000"),
});

// Server entry points may run at a different configured origin than the build.
export function getPublicEnv(
  source: Record<string, string | undefined> = process.env,
) {
  return publicSchema.parse(source);
}
