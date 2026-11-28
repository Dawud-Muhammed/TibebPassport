import { api, readJson } from "@/lib/security/api";
import { requireAccount } from "@/lib/commerce/http";
import { createCheckout, checkoutSchema } from "@/lib/commerce/service";
export function POST(request: Request) {
  return api(request, async () => {
    const user = await requireAccount();
    const input = await readJson(request, checkoutSchema);
    const orders = await createCheckout(user, input);
    return Response.json({ orders });
  });
}
