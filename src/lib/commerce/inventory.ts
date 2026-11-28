import "server-only";
import {
  readPrivateState,
  updatePrivateState,
} from "@/lib/store/private-state";
import {
  commerceSchema,
  holdsStock,
  initialCommerce,
  type CommerceState,
} from "./model";
export const readCommerce = () =>
  readPrivateState("commerce", commerceSchema, initialCommerce);
export const changeCommerce = <T>(update: (state: CommerceState) => T) =>
  updatePrivateState("commerce", commerceSchema, initialCommerce, update);
export function takenUnits(state: CommerceState) {
  return new Set(
    state.orders
      .filter((order) => holdsStock(order))
      .flatMap((order) => order.lines.map((line) => line.unitId)),
  );
}
export async function unavailableUnitIds() {
  return takenUnits(await readCommerce());
}
export async function hasBoughtDelivered(buyerId: string, itemId: string) {
  return (await readCommerce()).orders.some(
    (order) =>
      order.buyerId === buyerId &&
      order.status === "delivered" &&
      order.payment === "paid" &&
      order.lines.some((line) => line.itemId === itemId),
  );
}
export async function buyerPassports(buyerId: string) {
  return (await readCommerce()).orders
    .filter((o) => o.buyerId === buyerId && o.status === "delivered")
    .flatMap((o) =>
      o.lines
        .filter((l) => o.transfers[l.unitId])
        .map((l) => ({
          title: l.title,
          assetAddress: l.assetAddress,
          unitId: l.unitId,
          orderId: o.id,
          claimed: o.claims[l.unitId]?.confirmed ?? false,
        })),
    );
}
