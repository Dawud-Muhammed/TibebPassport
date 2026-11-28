import { after } from "next/server";
import { addressSchema } from "@/lib/domain/schemas";
import { getPublicEnv } from "@/lib/env-public";
import { countTag } from "@/lib/community/scans";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ address: string }> },
) {
  const { address } = await params;
  if (!addressSchema.safeParse(address).success)
    return new Response(null, { status: 404 });
  after(() => countTag(address).catch(() => undefined));
  return new Response(null, {
    status: 307,
    headers: {
      Location: new URL("/p/" + address, getPublicEnv().NEXT_PUBLIC_APP_URL)
        .href,
      "Cache-Control": "private, no-store",
    },
  });
}
