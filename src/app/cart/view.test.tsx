// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import CartView from "./view";
import { cartRows, cartSnapshot, writeCart } from "@/components/cart-add";
import { etb } from "@/lib/commerce/model";
const nav = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));
afterEach(() => {
  cleanup();
  localStorage.clear();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it("lets guests compare delivery costs and return to their cart after joining or logging in", async () => {
  writeCart([{ itemId: "basket", quantity: 1 }]);
  const quote = {
    itemId: "basket",
    quantity: 1,
    title: "Woven basket",
    coopId: "workshop",
    coopName: "Workshop",
    priceMinor: 12000,
    weightGrams: 500,
    available: 1,
    image: null,
    pickup: "Workshop",
    zones: [],
    ready: true,
    taxBps: 0,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ lines: [quote] })),
  );
  render(<CartView locale="en" account={null} />);
  await screen.findByText("Woven basket");
  expect(screen.getByLabelText("Delivery")).toBeTruthy();
  expect(screen.queryByLabelText("Recipient name")).toBeNull();
  expect(
    screen
      .getByRole("link", { name: "Log in to check out" })
      .getAttribute("href"),
  ).toBe("/account/login?next=/cart");
  expect(
    screen
      .getByRole("link", { name: "Create an account" })
      .getAttribute("href"),
  ).toBe("/account/register?next=/cart");
  expect(cartRows(cartSnapshot())).toEqual([{ itemId: "basket", quantity: 1 }]);
});
it("totals separate cooperative deliveries and sends the selected destination with the exact displayed quote", async () => {
  const ids = ["basket", "plate"];
  writeCart(ids.map((itemId) => ({ itemId, quantity: 1 })));
  const zones = [
    {
      id: "paris",
      countryCode: "FR",
      region: "Paris",
      label: { en: "Paris", am: "ፓሪስ" },
      baseMinor: 100,
      perKgMinor: 50,
      maxGrams: 1500,
    },
  ];
  const lines = ids.map((id, i) => ({
    itemId: id,
    quantity: 1,
    title: id.toUpperCase(),
    coopId: id,
    coopName: "Workshop " + id,
    priceMinor: 2500,
    available: 1,
    ready: true,
    weightGrams: i ? 1100 : 500,
    image: null,
    pickup: "Workshop " + id,
    zones,
    taxBps: 1000,
  }));
  const provider = vi.fn(async (url: string, _options: RequestInit) => {
    expect(_options.method).toBe("POST");
    return Response.json(
      url.endsWith("/cart") ? { lines } : { orders: ["ok"] },
    );
  });
  vi.stubGlobal("fetch", provider);
  render(
    <CartView
      locale="en"
      account={{
        displayName: "Test Buyer",
        email: "buyer@example.org",
        phone: "0912345678",
        addresses: [],
      }}
    />,
  );
  await screen.findByText("BASKET");
  expect(screen.getByText(etb(5850).replace(/\s/g, " "))).toBeTruthy();
  const select = screen.getByRole("combobox", { name: "Delivery" });
  fireEvent.change(select, { target: { value: "pickup" } });
  expect(screen.getByText(etb(5500).replace(/\s/g, " "))).toBeTruthy();
  fireEvent.change(select, { target: { value: "paris" } });
  fireEvent.change(screen.getByLabelText("City or town"), {
    target: { value: "Paris" },
  });
  fireEvent.change(screen.getByLabelText("Street and neighbourhood"), {
    target: { value: "Test street 12" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Continue to payment" }));
  await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/orders"));
  const input = JSON.parse(
    String(
      provider.mock.calls.find((c) => c[0].endsWith("/checkout"))![1].body,
    ),
  );
  expect(input).toMatchObject({
    expectedTotal: 5850,
    delivery: {
      method: "paris",
      city: "Paris",
      region: "Paris",
      country: "FR",
      notify: false,
    },
  });
  expect(localStorage.getItem("tibeb.cart.v1")).toBe("[]");
});
