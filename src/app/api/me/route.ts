import { addressSchema } from "@/lib/domain/schemas";
import { api } from "@/lib/security/api";
import { ownedPassports } from "@/lib/solana/holdings";

export function GET(request: Request) {
  return api(request, async () =>
    Response.json(
      await ownedPassports(
        addressSchema.parse(new URL(request.url).searchParams.get("wallet")),
      ),
    ),
  );
}
