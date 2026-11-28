import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { api, ApiError } from "@/lib/security/api";
import { syncCooperativeRegistry } from "@/lib/solana/issuer-registry";
export function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return api(request, async () => {
    const user = await currentMarketplaceUser();
    if (!user || !["admin", "verifier"].includes(user.role))
      throw new ApiError(403, "FORBIDDEN", "A reviewer must sign in.");
    return Response.json(await syncCooperativeRegistry((await params).id));
  });
}
