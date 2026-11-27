import { idSchema } from "@/lib/domain/schemas";
import { getStore } from "@/lib/store";
import { api, ApiError } from "@/lib/security/api";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/media/[id]">,
) {
  return api(request, async () => {
    const id = idSchema.parse((await params).id);
    const media = await getStore().get("media", id);
    if (!media)
      throw new ApiError(404, "IMAGE_MISSING", "This image is unavailable.");
    return new Response(Buffer.from(media.data, "base64"), {
      headers: {
        "Content-Type": media.contentType,
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
