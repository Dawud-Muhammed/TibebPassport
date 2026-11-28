import { idSchema } from "@/lib/domain/schemas";
import { getStore } from "@/lib/store";
import { api, ApiError } from "@/lib/security/api";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/metadata/[id]">,
) {
  return api(request, async () => {
    const id = idSchema.parse((await params).id);
    if (
      id.startsWith("unit-") &&
      (await (
        await import("@/lib/marketplace/products")
      ).makerConsentWithdrawn(id))
    )
      throw new ApiError(
        410,
        "CONSENT_WITHDRAWN",
        "The maker withdrew this story.",
      );
    const doc = await getStore().get("stories", id);
    if (!doc)
      throw new ApiError(
        404,
        "STORY_MISSING",
        "This story has not been registered.",
      );
    return Response.json(doc);
  });
}
