import { addressSchema } from "@/lib/domain/schemas";
import { api, ApiError } from "@/lib/security/api";
import { verifyPassport } from "@/lib/solana/verify";

export async function GET(
  request: Request,
  context: { params: Promise<{ address: string }> },
) {
  return api(request, async () => {
    const result = addressSchema.safeParse((await context.params).address);
    if (!result.success)
      throw new ApiError(
        400,
        "INVALID_ADDRESS",
        "Enter a valid Solana passport address.",
      );
    return Response.json(await verifyPassport(result.data), {
      headers: { "Cache-Control": "no-store" },
    });
  });
}
