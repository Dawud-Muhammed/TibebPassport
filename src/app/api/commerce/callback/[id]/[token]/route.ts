import { z } from "zod";
import { timingSafeEqual } from "node:crypto";
import { callbackToken } from "@/lib/commerce/chapa";
import { readCommerce } from "@/lib/commerce/inventory";
import { reconcile } from "@/lib/commerce/service";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string; token: string }> },
) {
  const { id, token } = await params;
  if (
    !process.env.CHAPA_WEBHOOK_SECRET ||
    !z.uuid().safeParse(id).success ||
    !/^[a-f\d]{64}$/i.test(token) ||
    !timingSafeEqual(
      Buffer.from(token, "hex"),
      Buffer.from(callbackToken(id), "hex"),
    )
  )
    return new Response(null, { status: 403 });
  try {
    const order = (await readCommerce()).orders.find((o) => o.id === id);
    if (order?.payment === "pending") await reconcile(id);
    return new Response(null, {
      status: 200,
      headers: { "cache-control": "no-store" },
    });
  } catch {
    return new Response(null, { status: 503 });
  }
}
