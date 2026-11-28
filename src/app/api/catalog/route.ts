import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import {
  changeProduct,
  commandSchema,
  saveProduct,
  submissionSchema,
} from "@/lib/marketplace/products";
import { api, ApiError, readJson } from "@/lib/security/api";

async function actor() {
  const user = await currentMarketplaceUser();
  if (!user) throw new ApiError(401, "SIGN_IN", "Sign in to manage crafts.");
  return user;
}
export function POST(request: Request) {
  return api(request, async () => {
    const user = await actor();
    const data = await readJson(request, submissionSchema, 630_000);
    return Response.json(
      { id: await saveProduct(user, data) },
      { status: 201 },
    );
  });
}
export function PATCH(request: Request) {
  return api(request, async () => {
    const user = await actor(),
      command = await readJson(request, commandSchema);
    await changeProduct(user, command);
    return Response.json({ id: command.id });
  });
}
