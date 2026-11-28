import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import bs58 from "bs58";
import { POST as webhook } from "@/app/api/commerce/webhook/route";
import { changeCommerce, readCommerce, unavailableUnitIds } from "./inventory";
import { createCheckout, openPayment, orderAction, reconcile } from "./service";
import { checkoutConfig, verifiedPayment, webhookAuthentic } from "./chapa";
import { dispatchNotices } from "./notifications";
import { recordPayment } from "./model";
const mocks = vi.hoisted(() => ({ listing: vi.fn(), transfer: vi.fn() }));
vi.mock("@/lib/community/commission", () => ({
  readCommissionRules: async () => ({}),
  commissionRate: () => 500,
}));
vi.mock("@/lib/community/templates", () => ({
  renderOrderMessage: async (_s: string, _l: string, f: string) => f,
}));
vi.mock("@/lib/marketplace/products", () => ({
  commerceListing: mocks.listing,
}));
vi.mock("./custody", () => ({ transferPassports: mocks.transfer }));
const buyer = { id: "buyer", role: "buyer" };
const delivery = {
  method: "pickup" as const,
  recipient: "Test buyer",
  email: "test@example.org",
  phone: "0912345678",
  address: "",
  notes: "",
  gift: "",
};
const input = () => ({
  requestId: randomUUID(),
  cart: [{ itemId: "one", quantity: 1 }],
  delivery,
});
let directory: string;
const secret = "webhook-test";
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "tibeb-commerce-"));
  vi.stubEnv(
    "TIBEB_PICKUP_POINTS_JSON",
    JSON.stringify({ east: "Workshop East", west: "Workshop West" }),
  );
  vi.stubEnv("TIBEB_DATA_DIR", directory);
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  vi.stubEnv("VERCEL", "");
  vi.stubEnv("CHAPA_SECRET_KEY", "CHASECK_TEST-" + "example");
  vi.stubEnv("CHAPA_WEBHOOK_SECRET", secret);
  vi.stubEnv("PASSPORT_CUSTODY_SECRET", randomBytes(32).toString("hex"));
  vi.stubEnv(
    "CHAPA_SUBACCOUNTS_JSON",
    JSON.stringify({ east: randomUUID(), west: randomUUID() }),
  );
  mocks.listing.mockImplementation(async (id: string) => ({
    id,
    cooperativeId: id === "one" ? "east" : "west",
    title: "Basket",
    priceEtb: 125.25,
    weightGrams: 500,
    units: [
      { id: id + "-unit", assetAddress: bs58.encode(Buffer.alloc(32, 1)) },
    ],
  }));
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  await rm(directory, { recursive: true, force: true });
});
describe("test commerce", () => {
  it("reserves one physical unit for just one buyer under contention and rolls back mixed carts", async () => {
    const attempts = await Promise.allSettled([
      createCheckout(buyer, input()),
      createCheckout({ ...buyer, id: "second" }, input()),
    ]);
    expect(attempts.filter((x) => x.status === "fulfilled")).toHaveLength(1);
    await expect(
      createCheckout(buyer, {
        ...input(),
        cart: [
          { itemId: "two", quantity: 1 },
          { itemId: "one", quantity: 1 },
        ],
      }),
    ).rejects.toThrow("quantity");
    expect(await unavailableUnitIds()).toEqual(new Set(["one-unit"]));
  });
  it("splits hosted checkout by cooperative and replays a cart submission once", async () => {
    const request = {
      ...input(),
      cart: [
        { itemId: "one", quantity: 1 },
        { itemId: "two", quantity: 1 },
      ],
    };
    const ids = await createCheckout(buyer, request);
    expect(ids).toHaveLength(2);
    expect(await createCheckout(buyer, request)).toEqual(ids);
    const fetcher = vi.fn(async () =>
      Response.json({
        status: "success",
        data: {
          checkout_url: "https://checkout.chapa.co/checkout/payment/test",
        },
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    await openPayment(ids[0]!, buyer);
    await openPayment(ids[0]!, buyer);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const orders = (await readCommerce()).orders;
    expect(orders[0]!.subaccount).not.toEqual(orders[1]!.subaccount);
    expect(orders[0]!.commission).toEqual(626);
  });
  it("refuses a live key, mismatched mode, price, currency and reference", () => {
    vi.stubEnv("CHAPA_SECRET_KEY", "live");
    expect(checkoutConfig).toThrow();
    const p = {
      tx_ref: "order",
      mode: "test",
      amount: "9.90",
      currency: "ETB",
      status: "success",
      reference: "p123",
    };
    const order = { ref: "order", total: 990 };
    expect(verifiedPayment(p, order).reference).toBe("p123");
    for (const mismatch of [
      { mode: "live" },
      { amount: "9.99" },
      { amount: "9.901" },
      { currency: "USD" },
      { tx_ref: "other" },
      { reference: null },
    ])
      expect(() => verifiedPayment({ ...p, ...mismatch }, order)).toThrow();
  });
  it("verifies webhook signatures and asks Chapa before changing state, including replay", async () => {
    const [id] = await createCheckout(buyer, input());
    const order = (await readCommerce()).orders[0]!;
    await changeCommerce((s) => {
      s.orders[0]!.initStarted = Date.now();
    });
    const raw = Buffer.from(
      JSON.stringify({ tx_ref: order.ref, status: "success" }),
    );
    const hash = createHmac("sha256", secret).update(raw).digest("hex");
    const request = (sign: string) =>
      new Request("https://example.org/api/commerce/webhook", {
        method: "POST",
        headers: { "x-chapa-signature": sign },
        body: raw,
      });
    const check = vi.fn(async () =>
      Response.json({
        status: "success",
        data: {
          tx_ref: order.ref,
          amount: "125.25",
          currency: "ETB",
          mode: "test",
          status: "pending",
          reference: null,
        },
      }),
    );
    vi.stubGlobal("fetch", check);
    expect(
      webhookAuthentic(
        raw,
        new Headers({
          "chapa-signature": createHmac("sha256", secret)
            .update(secret)
            .digest("hex"),
        }),
        secret,
      ),
    ).toBe(true);
    expect((await webhook(request("00".repeat(32)))).status).toBe(403);
    expect(check).not.toHaveBeenCalled();
    expect((await webhook(request(hash))).status).toBe(200);
    expect((await readCommerce()).ledger).toHaveLength(0);
    check.mockImplementation(async () =>
      Response.json({
        status: "success",
        data: {
          tx_ref: order.ref,
          amount: "125.25",
          currency: "ETB",
          mode: "test",
          status: "success",
          reference: "test-payment",
        },
      }),
    );
    await Promise.all([webhook(request(hash)), webhook(request(hash))]);
    expect((await readCommerce()).ledger).toHaveLength(1);
    expect((await readCommerce()).orders.find((o) => o.id === id)?.status).toBe(
      "paid",
    );
  });
  it("requires membership and a valid delivery proof, locks wrong code attempts and retains the order on transfer failure", async () => {
    const [id] = await createCheckout(buyer, input());
    await changeCommerce((s) =>
      recordPayment(s, s.orders[0]!, "test-payment", Date.now()),
    );
    const staff = {
      id: "worker",
      role: "cooperative_staff",
      cooperativeId: "east",
    };
    const call = (
      actor: typeof buyer,
      action: "accept" | "pack" | "ship" | "deliver" | "confirm",
      value = "",
    ) => orderAction(actor, { orderId: id!, action, value });
    await expect(call(buyer, "accept")).rejects.toThrow();
    await expect(
      call({ ...staff, cooperativeId: "west" } as typeof buyer, "accept"),
    ).rejects.toThrow();
    await call(staff, "accept");
    await call(staff, "pack");
    await call(staff, "ship", "label 123");
    for (let i = 0; i < 5; i++)
      await expect(call(staff, "deliver", "000000")).rejects.toThrow(
        "incorrect",
      );
    await expect(
      call(staff, "deliver", (await readCommerce()).orders[0]!.code),
    ).rejects.toThrow("Too many");
    mocks.transfer.mockRejectedValueOnce(new Error("network unavailable"));
    await expect(call(buyer, "confirm")).rejects.toThrow("network unavailable");
    expect((await readCommerce()).orders[0]!.status).toBe("delivered");
    await reconcile(id!);
    expect(mocks.transfer).toHaveBeenCalledTimes(2);
  });
  it("expires an unpaid hold and confirms a timeout refund before releasing a paid unit", async () => {
    const [id] = await createCheckout(buyer, input());
    const o = (await readCommerce()).orders[0]!;
    await reconcile(id!, o.created + 3600001);
    expect(await unavailableUnitIds()).toEqual(new Set());
    const [id2] = await createCheckout(buyer, input());
    const now = Date.now();
    await changeCommerce((s) =>
      recordPayment(s, s.orders[1]!, "test-payment", now),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        Response.json({
          status: "success",
          data: url.endsWith("verify")
            ? {
                ref_id: "refund123",
                payment_reference: "test-payment",
                amount: "125.25",
                currency: "ETB",
                status: "processing",
              }
            : { ref_id: "refund123" },
        }),
      ),
    );
    await reconcile(id2!, now + 48 * 3600000);
    expect((await readCommerce()).orders[1]!.refundPending).toBe(true);
    expect((await unavailableUnitIds()).size).toBe(1);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          status: "success",
          data: {
            ref_id: "refund123",
            payment_reference: "test-payment",
            amount: "125.25",
            currency: "ETB",
            status: "refunded",
          },
        }),
      ),
    );
    await Promise.all([reconcile(id2!), reconcile(id2!)]);
    expect((await unavailableUnitIds()).size).toBe(0);
    expect((await readCommerce()).ledger.map((l) => l.grossMinor)).toEqual([
      12525, -12525,
    ]);
  });
  it("sends a single opt-in message per event only to a verified contact", async () => {
    vi.stubEnv("RESEND_API_KEY", "test");
    vi.stubEnv("ORDER_EMAIL_FROM", "orders@example.org");
    const fetcher = vi.fn<
      (url: string, init: RequestInit) => Promise<Response>
    >(async () => Response.json({ id: "provider-email" }));
    vi.stubGlobal("fetch", fetcher);
    const request = input(),
      account = { ...buyer, email: "verified@example.org" };
    const [id] = await createCheckout(account, {
      ...request,
      delivery: { ...request.delivery, notify: true },
    });
    await Promise.all([dispatchNotices(id!), dispatchNotices(id!)]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetcher.mock.calls[0]![1].body));
    expect(body.to).toEqual([account.email]);
    expect((await readCommerce()).orders[0]!.notices.email0?.providerId).toBe(
      "provider-email",
    );
  });
  it("recovers an ambiguous refund response only after verifying the Chapa refund against the charge", async () => {
    const [id] = await createCheckout(buyer, input());
    await changeCommerce((s) => {
      const o = s.orders[0]!;
      recordPayment(s, o, "chapa-charge", Date.now());
      o.status = "cancelled";
      o.refundPending = true;
    });
    const fetcher = vi.fn(async () =>
      Response.json({
        status: "success",
        data: {
          ref_id: "refund123",
          payment_reference: "other",
          amount: "125.25",
          currency: "ETB",
          status: "refunded",
        },
      }),
    );
    vi.stubGlobal("fetch", fetcher);
    await expect(
      orderAction(
        { id: "support", role: "support" },
        { orderId: id!, action: "recover_refund", value: "refund123" },
      ),
    ).rejects.toThrow();
    expect((await readCommerce()).orders[0]!.payment).toBe("paid");
    fetcher.mockImplementation(async () =>
      Response.json({
        status: "success",
        data: {
          ref_id: "refund123",
          payment_reference: "chapa-charge",
          amount: "125.25",
          currency: "ETB",
          status: "refunded",
        },
      }),
    );
    await orderAction(
      { id: "support", role: "support" },
      { orderId: id!, action: "recover_refund", value: "refund123" },
    );
    expect((await readCommerce()).orders[0]!.payment).toBe("refunded");
  });
  it("quotes each cooperative's weight and tax, stores invoice values, and requires international shipping references", async () => {
    vi.stubEnv(
      "TIBEB_DELIVERY_ZONES_JSON",
      JSON.stringify({
        east: [
          {
            id: "europe",
            label: { en: "Paris", am: "ፓሪስ" },
            countryCode: "FR",
            region: "Paris",
            baseMinor: 300,
            perKgMinor: 120,
            maxGrams: 750,
          },
        ],
      }),
    );
    vi.stubEnv(
      "TIBEB_INVOICE_SELLERS_JSON",
      JSON.stringify({
        east: {
          businessName: "Test workshop",
          taxNumber: "test-tax-id",
          taxBps: 1000,
        },
      }),
    );
    const req = {
      ...input(),
      delivery: {
        ...delivery,
        method: "europe",
        city: "Paris",
        region: "Paris",
        country: "FR",
        address: "test address",
      },
    };
    await expect(
      createCheckout(buyer, { ...req, expectedTotal: 1 }),
    ).rejects.toThrow("Prices changed");
    expect(await unavailableUnitIds()).toEqual(new Set());
    const [id] = await createCheckout(buyer, { ...req, expectedTotal: 14198 });
    const order = (await readCommerce()).orders[0]!;
    expect([
      order.subtotal,
      order.tax,
      order.deliveryCost,
      order.total,
    ]).toEqual([12525, 1253, 420, 14198]);
    expect(order.invoiceSeller?.taxNumber).toBe("test-tax-id");
    await changeCommerce((s) => {
      recordPayment(s, s.orders[0]!, "test-charge", Date.now());
      s.orders[0]!.status = "packed";
    });
    const staff = {
      id: "worker",
      role: "cooperative_staff",
      cooperativeId: "east",
    };
    const ship = { orderId: id!, action: "ship" as const, value: "tracking-1" };
    await expect(orderAction(staff, ship)).rejects.toThrow(
      "customs declaration",
    );
    await orderAction(staff, {
      ...ship,
      customs: {
        carrier: "Test courier",
        declaration: "test customs",
        originCertificate: "test origin",
      },
    });
    expect((await readCommerce()).orders[0]!.customs?.declaration).toBe(
      "test customs",
    );
  });
});
