import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { archiveInput, attachArchive } from "@/lib/marketplace/products";
import { api, ApiError, readJson } from "@/lib/security/api";
export function POST(request: Request) {
  return api(request, async () => {
    const user = await currentMarketplaceUser();
    if (!user) throw new ApiError(401, "SIGN_IN", "Sign in to continue.");
    await attachArchive(user, await readJson(request, archiveInput));
    return Response.json({ saved: true });
  });
}
