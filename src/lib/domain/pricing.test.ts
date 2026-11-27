import { expect, it } from "vitest";
import { priceBreakdown } from "./pricing";

it("splits a price without dropping a lamport", () => {
  expect(priceBreakdown(1500, 15000, 500)).toMatchObject({
    priceLamports: 100000000,
    commissionLamports: 5000000,
    cooperativeLamports: 95000000,
  });
  const uneven = priceBreakdown(1.23, 485.1, 333);
  expect(uneven.priceLamports).toBe(2535560);
  expect(uneven.commissionLamports).toBe(84434);
  expect(uneven.commissionLamports + uneven.cooperativeLamports).toBe(
    uneven.priceLamports,
  );
});

it("rounds half a lamport up and floors the operator's share", () => {
  expect(priceBreakdown(1.5e-9, 1, 4999)).toMatchObject({
    priceLamports: 2,
    commissionLamports: 0,
  });
  expect(priceBreakdown(1, 3, 0).cooperativeLamports).toBe(333333333);
  expect(priceBreakdown(1, 3, 10000).cooperativeLamports).toBe(0);
});

it("rejects amounts below one rounded lamport and unsafe prices, rates or commissions", () => {
  for (const [price, rate, bps] of [
    [0, 1, 1],
    [1, 0, 1],
    [1e-20, 1, 1],
    [1, 1, 10001],
    [1, 1, 1.2],
    [1e20, 1, 100],
  ] as const) {
    expect(() => priceBreakdown(price, rate, bps)).toThrow();
  }
});
