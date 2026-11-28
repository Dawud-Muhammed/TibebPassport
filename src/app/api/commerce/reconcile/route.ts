import { timingSafeEqual, createHash } from "node:crypto";
import { hasNotices } from "@/lib/commerce/notifications";
import { readCommerce, changeCommerce } from "@/lib/commerce/inventory";
import { reconcile } from "@/lib/commerce/service";
export const maxDuration = 60;
const hash = (value: string) => createHash("sha256").update(value).digest();
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (
    !secret ||
    !timingSafeEqual(
      hash(request.headers.get("authorization") ?? ""),
      hash("Bearer " + secret),
    )
  )
    return new Response(null, { status: 401 });
  const orders = (await readCommerce()).orders
    .filter(
      (o) => o.payment === "pending" || o.payment === "paid" || hasNotices(o),
    )
    .sort((a, b) => a.lastChecked - b.lastChecked);
  const deadline = Date.now() + 45000;
  let checked = 0,
    errors = 0;
  for (let i = 0; i < orders.length && Date.now() < deadline; i += 4) {
    const batch = orders.slice(i, i + 4),
      ids = new Set(batch.map((o) => o.id));
    await changeCommerce((s) => {
      for (const order of s.orders)
        if (ids.has(order.id)) order.lastChecked = Date.now();
    });
    const results = await Promise.allSettled(
      batch.map((o) => reconcile(o.id, Date.now(), true)),
    );
    checked += results.length;
    errors += results.filter((r) => r.status === "rejected").length;
  }
  return Response.json(
    { checked, errors, remaining: orders.length - checked },
    { status: errors ? 503 : 200, headers: { "cache-control": "no-store" } },
  );
}
