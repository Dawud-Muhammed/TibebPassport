import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { visibleMakerPhoto } from "@/lib/marketplace/products";
import { api, ApiError } from "@/lib/security/api";
export function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return api(request, async () => {
    const [user, { id }] = await Promise.all([
      currentMarketplaceUser(),
      params,
    ]);
    const photo = await visibleMakerPhoto(id, user);
    if (!photo)
      throw new ApiError(
        404,
        "IMAGE_MISSING",
        "This maker’s photo is unavailable.",
      );
    return new Response(Buffer.from(photo.data, "base64"), {
      headers: {
        "content-type": photo.contentType,
        "x-content-type-options": "nosniff",
      },
    });
  });
}
