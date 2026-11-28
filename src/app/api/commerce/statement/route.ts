import { z } from "zod";
import { api } from "@/lib/security/api";
import { requireAccount } from "@/lib/commerce/http";
import { readCommerce } from "@/lib/commerce/inventory";
import { canManage, isStaff } from "@/lib/commerce/model";
const cell = (v: string | number) =>
  '"' +
  String(v)
    .replace(/^[=+@\t\r]|^-(?!\d+(?:\.\d+)?$)/, "'$&")
    .replaceAll('"', '""') +
  '"';
export function GET(req: Request) {
  return api(req, async () => {
    const user = await requireAccount();
    const state = await readCommerce();
    const month = z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .parse(
        new URL(req.url).searchParams.get("month") ??
          new Date().toISOString().slice(0, 7),
      );
    const ids = new Set(
      state.orders
        .filter(
          (o) => canManage(user) || isStaff(user, o) || o.buyerId === user.id,
        )
        .map((o) => o.id),
    );
    const rows = state.ledger
      .filter(
        (e) =>
          ids.has(e.orderId) && new Date(e.at).toISOString().startsWith(month),
      )
      .map((e) => [
        e.orderId,
        new Date(e.at).toISOString(),
        e.kind,
        (e.grossMinor / 100).toFixed(2),
        (e.commissionMinor / 100).toFixed(2),
        (e.cooperativeGrossMinor / 100).toFixed(2),
        e.providerFeeMinor === undefined
          ? ""
          : (e.providerFeeMinor / 100).toFixed(2),
        e.providerReference,
      ]);
    const header =
      "Order,UTC time,Test event,ETB gross,ETB commission,ETB cooperative share before Chapa fees,ETB fee reported by Chapa,Chapa reference";
    return new Response(
      [header, ...rows.map((row) => row.map(cell).join(","))].join("\r\n"),
      {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition":
            'attachment; filename="tibeb-test-' + month + '.csv"',
        },
      },
    );
  });
}
