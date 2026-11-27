import { z } from "zod";
import { idSchema } from "@/lib/domain/schemas";
import { api, readJson } from "@/lib/security/api";
import { setListing } from "@/lib/security/registration";
import { requireCooperative } from "@/lib/security/session";

export function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return api(request, async () => {
    await requireCooperative(request);
    const id = idSchema.parse((await params).id);
    const { listed } = await readJson(
      request,
      z.strictObject({ listed: z.boolean() }),
      2048,
    );
    return Response.json(await setListing(id, listed));
  });
}
