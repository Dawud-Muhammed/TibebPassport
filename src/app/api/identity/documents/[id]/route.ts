import { currentAccount } from "@/lib/identity/session";
import { authorizedDocument } from "@/lib/identity/service";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const headers = {
    "cache-control": "private, no-store",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; sandbox",
  };
  const user = await currentAccount();
  if (!user) return new Response(null, { status: 401, headers });
  const doc = await authorizedDocument((await params).id, user);
  if (!doc) return new Response(null, { status: 404, headers });
  return new Response(Uint8Array.from(doc.data), {
    headers: {
      ...headers,
      "content-type": doc.type,
      "content-disposition":
        'attachment; filename="document.' +
        { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }[
          doc.type
        ] +
        '"',
    },
  });
}
