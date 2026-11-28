import "server-only";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { ApiError } from "@/lib/security/api";
export async function requireAccount() {
  const user = await currentMarketplaceUser();
  if (!user)
    throw new ApiError(401, "LOGIN_REQUIRED", "Sign in to see your orders.");
  return user;
}
