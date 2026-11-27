import { idSchema } from "@/lib/domain/schemas";
import { getStore } from "@/lib/store";
import { api, ApiError } from "@/lib/security/api";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/metadata/[id]">,
) {
  return api(request, async () => {
    const id = idSchema.parse((await params).id);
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
