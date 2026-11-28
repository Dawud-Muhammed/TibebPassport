import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { reviewPhoto } from "@/lib/marketplace/products";
import { api, ApiError } from "@/lib/security/api";
export function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return api(request, async () => {
    const user = await currentMarketplaceUser();
    const photo = user && (await reviewPhoto(user, (await params).id));
    if (!photo)
      throw new ApiError(404, "NOT_FOUND", "Review photo unavailable.");
    return new Response(Buffer.from(photo.data, "base64"), {
      headers: {
        "content-type": photo.contentType,
        "x-content-type-options": "nosniff",
      },
    });
  });
}
