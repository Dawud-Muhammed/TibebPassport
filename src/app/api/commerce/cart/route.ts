import { api, readJson } from "@/lib/security/api";
import { cartSchema } from "@/lib/commerce/model";
import { loadCart } from "@/lib/commerce/service";
import { unavailableUnitIds } from "@/lib/commerce/inventory";
import {
  pickupPoints,
  shippingConfig,
  invoiceSellers,
} from "@/lib/commerce/delivery";
import { checkoutConfig } from "@/lib/commerce/chapa";
export function POST(request: Request) {
  return api(request, async () => {
    const cart = await readJson(request, cartSchema);
    const [rows, taken] = await Promise.all([
      loadCart(cart),
      unavailableUnitIds(),
    ]);
    const pickups = pickupPoints(),
      zonesFor = shippingConfig(),
      sellers = invoiceSellers();
    let subaccounts: Record<string, string> = {};
    try {
      if (/^[\da-f]{64}$/i.test(process.env.PASSPORT_CUSTODY_SECRET ?? ""))
        subaccounts = checkoutConfig().subaccounts;
    } catch {}
    return Response.json({
      lines: rows.map(({ itemId, quantity, listing }) => ({
        itemId,
        quantity,
        title: listing?.title ?? null,
        coopName: listing?.cooperativeName ?? null,
        image: listing?.image ?? null,
        coopId: listing?.cooperativeId ?? null,
        priceMinor: Math.round((listing?.priceEtb ?? 0) * 100),
        weightGrams: listing?.weightGrams ?? 0,
        pickup: listing ? (pickups[listing.cooperativeId] ?? null) : null,
        available:
          listing?.units.filter((unit) => !taken.has(unit.id)).length ?? 0,
        zones: listing ? zonesFor(listing.cooperativeId) : [],
        taxBps: listing ? (sellers[listing.cooperativeId]?.taxBps ?? 0) : 0,
        ready: !!(listing && subaccounts[listing.cooperativeId]),
      })),
    });
  });
}
