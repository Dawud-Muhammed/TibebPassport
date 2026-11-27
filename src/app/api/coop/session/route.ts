import { z } from "zod";
import { api, readJson } from "@/lib/security/api";
import { openCoopSession } from "@/lib/security/session";

export function POST(request: Request) {
  return api(request, async () => {
    const { code } = await readJson(
      request,
      z.strictObject({ code: z.string().min(1).max(256) }),
      2048,
    );
    return openCoopSession(request, code);
  });
}
