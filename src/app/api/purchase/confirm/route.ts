import { api, readJson } from "@/lib/security/api";
import { confirmPurchase, confirmSchema } from "@/lib/solana/checkout";

export function POST(request: Request) {
  return api(request, async () =>
    Response.json(
      await confirmPurchase(await readJson(request, confirmSchema, 4096)),
    ),
  );
}
