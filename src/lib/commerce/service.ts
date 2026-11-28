import "server-only";
import { createHash, randomInt, randomUUID } from "node:crypto";
import { z } from "zod";
import { ApiError } from "@/lib/security/api";
import {
  readCommissionRules,
  commissionRate,
} from "@/lib/community/commission";
import { dispatchNotices } from "./notifications";
import { zoneCost, taxCost } from "./delivery-rates";
import { pickupPoints, shippingConfig, invoiceSellers } from "./delivery";
import { commerceListing } from "@/lib/marketplace/products";
import {
  readCommerce,
  changeCommerce,
  takenUnits,
  hasBoughtDelivered,
} from "./inventory";
import {
  canManage,
  canView,
  isStaff,
  event,
  recordPayment,
  recordRefund,
  orderSchema,
  cartSchema,
  deliverySchema,
  type Order,
  type Actor,
  type Cart,
} from "./model";
import {
  checkoutConfig,
  initialize,
  verifyPayment,
  cancelPayment,
  startRefund,
  checkRefund,
} from "./chapa";
export const hasDeliveredPurchase = hasBoughtDelivered;
export const checkoutSchema = z.strictObject({
  requestId: z.uuid(),
  cart: cartSchema,
  delivery: deliverySchema,
  expectedTotal: z.int().nonnegative().optional(),
});
const conflict = (message: string) =>
  new ApiError(409, "ORDER_ACTION", message);
const hidden = () => new ApiError(404, "ORDER_NOT_FOUND", "Order not found.");
const hour = 3600000;
export async function loadCart(cart: Cart) {
  return Promise.all(
    cart.map(async (row) => ({
      ...row,
      listing: await commerceListing(row.itemId),
    })),
  );
}
export async function createCheckout(
  user: Actor,
  input: z.infer<typeof checkoutSchema>,
) {
  const config = checkoutConfig();
  if (!/^[\da-f]{64}$/i.test(process.env.PASSPORT_CUSTODY_SECRET ?? ""))
    throw new ApiError(
      503,
      "CHECKOUT_OFFLINE",
      "Test checkout is unavailable. Your cart is saved.",
    );
  const requestDigest = createHash("sha256")
    .update(JSON.stringify([input.cart, input.delivery]))
    .digest("hex");
  const findExisting = (orders: Order[]) => {
    const previous = orders.filter(
      (o) => o.buyerId === user.id && o.requestId === input.requestId,
    );
    if (
      previous.some((o) => o.requestDigest && o.requestDigest !== requestDigest)
    )
      throw conflict(
        "An order already exists for this checkout. Open Orders to continue.",
      );
    return previous;
  };
  const cached = findExisting((await readCommerce()).orders);
  if (cached.length) return cached.map((o) => o.id);
  const [cart, rules] = await Promise.all([
    loadCart(input.cart),
    readCommissionRules(),
  ]);
  const pickups = pickupPoints(),
    zonesFor = shippingConfig(),
    sellers = invoiceSellers();
  const now = Date.now(),
    groupId = randomUUID();
  const ids = await changeCommerce((state) => {
    const existing = findExisting(state.orders);
    if (existing.length) return existing.map((o) => o.id);
    const taken = takenUnits(state),
      group = new Map<string, Order>();
    for (const { listing, quantity } of cart) {
      if (!listing)
        throw conflict(
          "An item is no longer available. Remove it from your cart.",
        );
      const subaccount = config.subaccounts[listing.cooperativeId];
      if (!subaccount)
        throw conflict("This cooperative is not taking test payments yet.");
      const units = listing.units
        .filter((u) => !taken.has(u.id))
        .slice(0, quantity);
      if (units.length !== quantity)
        throw conflict(
          "This quantity is no longer available. Update your cart.",
        );
      const lines = units.map((unit) => ({
        itemId: listing.id,
        title: listing.title,
        image: listing.image,
        unitId: unit.id,
        assetAddress: unit.assetAddress,
        priceMinor: Math.round(listing.priceEtb * 100),
        commissionBps: commissionRate(
          rules,
          listing.cooperativeId,
          listing.category,
        ),
        weightGrams: listing.weightGrams,
      }));
      units.forEach((unit) => taken.add(unit.id));
      const previous = group.get(listing.cooperativeId);
      if (previous) {
        previous.lines.push(...lines);
        continue;
      }
      const pickupPoint = pickups[listing.cooperativeId];
      if (input.delivery.method === "pickup" && !pickupPoint)
        throw conflict(
          "Pickup is unavailable for this cooperative. Select delivery.",
        );
      const id = randomUUID();
      const order = orderSchema.parse({
        id,
        groupId,
        requestId: input.requestId,
        requestDigest,
        buyerId: user.id,
        coopId: listing.cooperativeId,
        coopName: listing.cooperativeName,
        ref: "tb-" + id.replaceAll("-", ""),
        lines,
        delivery: input.delivery,
        pickupPoint:
          input.delivery.method === "pickup" ? pickupPoint : undefined,
        contacts: input.delivery.notify
          ? {
              email: user.email,
              phone: user.phone,
              language: user.language ?? "en",
            }
          : undefined,
        subaccount,
        subtotal: 0,
        deliveryCost: 0,
        tax: 0,
        total: 0,
        commission: 0,
        payment: "pending",
        status: "placed",
        created: now,
        code: String(randomInt(100000, 1000000)),
        timeline: [],
      });
      group.set(listing.cooperativeId, order);
      event(order, "placed", user.id, now);
    }
    for (const order of group.values()) {
      order.subtotal = order.lines.reduce((n, line) => n + line.priceMinor, 0);
      order.commission = order.lines.reduce(
        (sum, line) =>
          sum + Math.floor((line.priceMinor * line.commissionBps!) / 10000),
        0,
      );
      const grams = order.lines.reduce(
        (sum, line) => sum + line.weightGrams,
        0,
      );
      if (input.delivery.method !== "pickup") {
        const zone = zonesFor(order.coopId).find(
          (z) => z.id === input.delivery.method,
        );
        if (
          !zone ||
          grams > zone.maxGrams ||
          zone.countryCode !== input.delivery.country ||
          zone.region !== input.delivery.region ||
          !input.delivery.city
        )
          throw conflict(
            "This destination or parcel weight is unavailable. Review delivery in your cart.",
          );
        order.deliveryCost = zoneCost(zone, grams);
        order.destination = {
          label: zone.label,
          countryCode: zone.countryCode,
          region: zone.region,
        };
      }
      order.invoiceSeller = sellers[order.coopId];
      order.tax = taxCost(order.subtotal, order.invoiceSeller?.taxBps ?? 0);
      order.total = order.subtotal + order.deliveryCost + order.tax;
      state.orders.push(order);
    }
    if (
      input.expectedTotal !== undefined &&
      input.expectedTotal !==
        [...group.values()].reduce((sum, order) => sum + order.total, 0)
    )
      throw conflict("Prices changed. Refresh your cart and check the total.");
    return [...group.values()].map((o) => o.id);
  });
  await Promise.allSettled(ids.map(dispatchNotices));
  return ids;
}
async function getOrder(id: string, user: Actor) {
  const order = (await readCommerce()).orders.find(
    (o) => o.id === id && canView(user, o),
  );
  if (!order) throw hidden();
  return order;
}
export async function openPayment(id: string, user: Actor) {
  const order = await getOrder(id, user);
  if (
    order.buyerId !== user.id ||
    order.payment !== "pending" ||
    Date.now() - order.created >= hour
  )
    throw conflict("This payment is no longer available.");
  const currentListings = await Promise.all(
    [...new Set(order.lines.map((l) => l.itemId))].map(commerceListing),
  );
  const stillAvailable = new Set(
    currentListings.flatMap((p) => p?.units.map((u) => u.assetAddress) ?? []),
  );
  if (order.lines.some((l) => !stillAvailable.has(l.assetAddress)))
    throw conflict(
      "A passport is no longer available. Contact the cooperative before paying.",
    );
  if (order.checkout) return order.checkout;
  const reserved = await changeCommerce((state) => {
    const now = Date.now();
    const current = state.orders.find((o) => o.id === id);
    if (
      !current ||
      current.payment !== "pending" ||
      now - current.created >= hour
    )
      throw conflict("This payment is no longer available.");
    if (current.checkout) return current.checkout;
    if (current.initStarted && now - current.initStarted < 30000)
      throw conflict("Payment is being prepared. Try again shortly.");
    current.initStarted = now;
    return null;
  });
  if (reserved) return reserved;
  const url = await initialize(order);
  return changeCommerce((state) => {
    const current = state.orders.find((o) => o.id === id);
    if (!current || current.payment !== "pending")
      throw conflict("Payment is closed.");
    current.checkout = url;
    return url;
  });
}
function requestRefund(order: Order, actor: string, now: number) {
  if (order.payment !== "paid" || order.refundPending) return;
  order.refundPending = true;
  order.status = "cancelled";
  event(order, "refund_requested", actor, now);
}
export async function reconcile(id: string, now = Date.now(), audit = false) {
  try {
    await reconcileOrder(id, now, audit);
  } finally {
    await dispatchNotices(id).catch(() => undefined);
  }
}
async function reconcileOrder(
  id: string,
  now: number,
  audit: boolean,
  cancellationActor?: string,
) {
  const order = (await readCommerce()).orders.find((o) => o.id === id);
  if (!order) throw hidden();
  if (order.payment === "pending") {
    const overdue = !!cancellationActor || now - order.created >= hour;
    // No hosted session was ever requested. Expire and release inventory atomically.
    if (!order.initStarted) {
      if (overdue)
        await changeCommerce((s) => {
          const o = s.orders.find((x) => x.id === id)!;
          if (!o.initStarted && o.payment === "pending") {
            o.payment = "expired";
            o.status = "cancelled";
            event(
              o,
              cancellationActor ? "cancelled" : "expired",
              cancellationActor ?? "clock",
              now,
            );
          }
        });
      return;
    }
    let stop: "failed" | "expired" | null = null;
    const payment = await verifyPayment(order).catch(async (error: unknown) => {
      // Only a confirmed provider cancellation can release an initialized reservation.
      if (!overdue) throw error;
      await cancelPayment(order);
      return { status: "expired", reference: null, providerFee: undefined };
    });
    if (payment.status === "success" && payment.reference) {
      const ref = payment.reference;
      await changeCommerce((s) =>
        recordPayment(
          s,
          s.orders.find((x) => x.id === id)!,
          ref,
          now,
          payment.providerFee,
        ),
      );
      return;
    }
    if (["cancelled", "expired"].includes(payment.status)) stop = "expired";
    // Chapa allows retries after a failed attempt. First close the hosted link.
    else if (overdue || payment.status === "failed") {
      await cancelPayment(order);
      stop = payment.status === "failed" ? "failed" : "expired";
    }
    if (stop) {
      const status = stop;
      await changeCommerce((s) => {
        const o = s.orders.find((x) => x.id === id)!;
        if (o.payment === "pending") {
          o.payment = status;
          o.status = "cancelled";
          event(
            o,
            cancellationActor ? "cancelled" : status,
            cancellationActor ?? "chapa",
            now,
          );
        }
      });
    }
    return;
  }
  if (order.payment !== "paid") return;
  if (order.paymentReview && !audit && !order.refundPending)
    throw conflict("Chapa flagged this payment for review.");
  if (audit && !order.refundPending) {
    const p = await verifyPayment(order);
    const match = p.status === "success" && p.reference === order.providerRef;
    await changeCommerce((s) => {
      const o = s.orders.find((x) => x.id === id)!;
      o.paymentReview = !match;
    });
    if (!match) throw conflict("Chapa flagged this payment for review.");
  }
  if (
    order.status === "paid" &&
    order.paidAt &&
    now - order.paidAt >= 48 * hour
  ) {
    await changeCommerce((state) => {
      const current = state.orders.find((x) => x.id === id)!;
      if (current.status === "paid") requestRefund(current, "clock", now);
    });
  }
  const fresh = (await readCommerce()).orders.find((o) => o.id === id)!;
  if (fresh.refundPending) {
    if (fresh.refundReversed) return;
    if (!fresh.refundRef) {
      const acquired = await changeCommerce((s) => {
        const o = s.orders.find((x) => x.id === id)!;
        if (
          o.refundRef ||
          !o.refundPending ||
          (o.refundAttempt && now - o.refundAttempt < 60000)
        )
          return false;
        o.refundAttempt = now;
        return true;
      });
      if (!acquired) return;
      // Reuse the same provider-side unique reference across retries.
      const ref = await startRefund(fresh);
      await changeCommerce((s) => {
        s.orders.find((x) => x.id === id)!.refundRef = ref;
      });
      fresh.refundRef = ref;
    }
    const status = await checkRefund(fresh);
    if (status === "refunded")
      await changeCommerce((s) =>
        recordRefund(
          s,
          s.orders.find((x) => x.id === id)!,
          fresh.refundRef!,
          now,
        ),
      );
    if (status === "reversed")
      await changeCommerce((s) => {
        s.orders.find((x) => x.id === id)!.refundReversed = true;
      });
  }
  if (
    fresh.status === "delivered" &&
    (!fresh.dispute || !!fresh.dispute.resolution) &&
    !fresh.paymentReview &&
    !fresh.refundPending &&
    fresh.lines.some(
      (l) =>
        !fresh.transfers[l.unitId] ||
        fresh.claims[l.unitId]?.confirmed === false,
    )
  ) {
    const { transferPassports } = await import("./custody");
    await transferPassports(fresh);
  }
}
// Chapa can accept a refund before the initial response reaches our database.
// A webhook or a support operator can supply its reference. Re-query Chapa first.
export async function recoverRefund(order: Order, ref: string) {
  if (
    !order.refundPending ||
    order.payment !== "paid" ||
    (order.refundRef && order.refundRef !== ref && !order.refundReversed)
  )
    throw conflict("There is no matching refund request.");
  const status = await checkRefund({ ...order, refundRef: ref });
  await changeCommerce((s) => {
    const o = s.orders.find((x) => x.id === order.id)!;
    if (o.payment === "refunded") return;
    if (
      !o.refundPending ||
      (o.refundRef && o.refundRef !== ref && !o.refundReversed)
    )
      throw conflict("Another refund is already recorded.");
    o.refundRef = ref;
    o.refundReversed = status === "reversed";
    if (status === "refunded") recordRefund(s, o, ref, Date.now());
  });
}
export const actionSchema = z.strictObject({
  orderId: z.uuid(),
  action: z.enum([
    "pay",
    "cancel",
    "refresh",
    "recover_refund",
    "accept",
    "pack",
    "ship",
    "deliver",
    "confirm",
    "dispute",
    "respond",
    "resolve",
    "refund",
  ]),
  value: z.string().trim().max(1000).default(""),
  customs: z
    .strictObject({
      carrier: z.string().trim().min(2).max(90),
      declaration: z.string().trim().min(2).max(180),
      originCertificate: z.string().trim().min(2).max(180),
    })
    .optional(),
});
export async function orderAction(
  user: Actor,
  input: z.infer<typeof actionSchema>,
) {
  const { orderId: id, action, value } = input;
  const order = await getOrder(id, user);
  if (action === "recover_refund") {
    if (!canManage(user)) throw hidden();
    await recoverRefund(order, z.string().min(1).max(180).parse(value));
    await dispatchNotices(id).catch(() => undefined);
    return {};
  }
  if (action === "cancel") {
    if (order.buyerId !== user.id || order.payment !== "pending")
      throw conflict("This order cannot be cancelled here.");
    await reconcileOrder(id, Date.now(), false, user.id);
    await dispatchNotices(id).catch(() => undefined);
    return {};
  }
  if (action === "pay") return { url: await openPayment(id, user) };
  if (action === "refresh") {
    await reconcile(id);
    return {};
  }
  const ok = await changeCommerce((s) => {
    const o = s.orders.find((x) => x.id === id)!;
    const buyer = o.buyerId === user.id,
      staff = isStaff(user, o),
      manager = canManage(user),
      now = Date.now();
    if (o.payment !== "paid")
      throw conflict("This order has no confirmed payment.");
    if (action === "dispute" && buyer && !o.dispute && value.length >= 5) {
      o.dispute = { opened: now, buyerNote: value };
      event(o, "dispute_opened", user.id);
      return true;
    }
    if (
      action === "respond" &&
      staff &&
      o.dispute &&
      !o.dispute.resolution &&
      value.length >= 5
    ) {
      o.dispute.sellerNote = value;
      return true;
    }
    if (
      (action === "resolve" || action === "refund") &&
      manager &&
      o.dispute &&
      !o.dispute.resolution &&
      value.length >= 5
    ) {
      // Once the passport leaves custody, the physical return and its ownership need separate review.
      if (action === "refund" && o.status === "delivered")
        throw conflict(
          "The craft has been delivered. Arrange its return before issuing a refund.",
        );
      o.dispute.resolution = action + ": " + value;
      event(o, "dispute_closed", user.id);
      if (action === "refund") requestRefund(o, user.id, now);
      return true;
    }
    if (
      o.paymentReview ||
      o.refundPending ||
      (o.dispute && !o.dispute.resolution)
    )
      throw conflict("This order is being reviewed.");
    if (
      action === "accept" &&
      staff &&
      o.status === "paid" &&
      o.paidAt &&
      now - o.paidAt < 48 * hour
    )
      o.status = "accepted";
    else if (action === "pack" && staff && o.status === "accepted")
      o.status = "packed";
    else if (
      action === "ship" &&
      staff &&
      o.status === "packed" &&
      value.length >= 2
    ) {
      if (o.destination && o.destination.countryCode !== "ET" && !input.customs)
        throw conflict(
          "Add the carrier, customs declaration and certificate of origin references.",
        );
      o.customs = input.customs;
      o.status = "shipped";
      o.tracking = value.slice(0, 180);
    } else if (
      o.status === "shipped" &&
      ((action === "deliver" && staff) || (action === "confirm" && buyer))
    ) {
      if (action === "deliver") {
        if (o.codeAttempts >= 5 && now - (o.lastCodeAttempt ?? 0) < hour)
          throw conflict(
            "Too many attempts. Ask the buyer to confirm delivery.",
          );
        if (now - (o.lastCodeAttempt ?? 0) >= hour) o.codeAttempts = 0;
        if (value !== o.code) {
          o.codeAttempts++;
          o.lastCodeAttempt = now;
          return false;
        }
      }
      o.status = "delivered";
    } else throw conflict("That action is unavailable for this order.");
    event(o, o.status, user.id);
    return true;
  });
  if (!ok) throw conflict("The delivery code is incorrect.");
  if (action === "confirm" || action === "deliver" || action === "refund")
    await reconcile(order.id);
  else await dispatchNotices(id).catch(() => undefined);
  return {};
}
