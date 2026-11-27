import { api, readJson } from "@/lib/security/api";
import { preparePurchase, prepareSchema } from "@/lib/solana/checkout";

export function POST(request: Request) {
  return api(request, async () =>
    Response.json(
      await preparePurchase(await readJson(request, prepareSchema, 4096)),
    ),
  );
}
