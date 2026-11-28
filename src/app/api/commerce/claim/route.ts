import { api, readJson } from "@/lib/security/api";
import { requireAccount } from "@/lib/commerce/http";
import { claimPassport, claimSchema } from "@/lib/commerce/custody";
export function POST(request: Request) {
  return api(request, async () => {
    const user = await requireAccount();
    const input = await readJson(request, claimSchema);
    await claimPassport(user, input);
    return Response.json({ ok: true });
  });
}
