import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { archivableStory } from "@/lib/marketplace/products";
import { api, ApiError } from "@/lib/security/api";
export function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; unitId: string }> },
) {
  return api(request, async () => {
    const [user, { id, unitId }] = await Promise.all([
      currentMarketplaceUser(),
      params,
    ]);
    if (!user) throw new ApiError(401, "SIGN_IN", "Sign in to continue.");
    const { bytes, unit } = await archivableStory(user, id, unitId);
    return new Response(new Uint8Array(bytes), {
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": 'attachment; filename="' + unit.id + '.json"',
      },
    });
  });
}
