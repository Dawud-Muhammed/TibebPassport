import { api, readJson } from "@/lib/security/api";
import { requireAccount } from "@/lib/commerce/http";
import { orderAction, actionSchema } from "@/lib/commerce/service";
export function POST(request: Request) {
  return api(request, async () => {
    const user = await requireAccount();
    const input = await readJson(request, actionSchema);
    return Response.json(await orderAction(user, input));
  });
}
