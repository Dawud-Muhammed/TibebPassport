import { z } from "zod";
import { webhookAuthentic } from "@/lib/commerce/chapa";
import { readCommerce } from "@/lib/commerce/inventory";
import { reconcile, recoverRefund } from "@/lib/commerce/service";
export async function POST(request: Request) {
  const max = 32768;
  if (Number(request.headers.get("content-length")) > max)
    return new Response(null, { status: 413 });
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400 });
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) {
        await reader.cancel();
        return new Response(null, { status: 413 });
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const raw = Buffer.concat(chunks);
  if (
    !webhookAuthentic(
      raw,
      request.headers,
      process.env.CHAPA_WEBHOOK_SECRET ?? "",
    )
  )
    return new Response(null, { status: 403 });
  let payload: unknown;
  try {
    payload = JSON.parse(raw.toString("utf8"));
  } catch {
    return new Response(null, { status: 400 });
  }
  const info = z
    .object({
      tx_ref: z.string().max(180).optional(),
      ref_id: z.string().max(180).optional(),
      payment_reference: z.string().max(180).optional(),
    })
    .safeParse(payload);
  if (!info.success) return new Response(null, { status: 400 });
  try {
    const { tx_ref, ref_id, payment_reference } = info.data;
    const order = (await readCommerce()).orders.find(
      (o) =>
        (tx_ref && o.ref === tx_ref) ||
        (ref_id && o.refundRef === ref_id) ||
        (payment_reference && o.providerRef === payment_reference),
    );
    if (
      order?.refundPending &&
      ref_id &&
      payment_reference === order.providerRef &&
      (!order.refundRef || order.refundReversed)
    )
      await recoverRefund(order, ref_id);
    if (order) await reconcile(order.id, Date.now(), true);
    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
