import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { viewThread, sendMessage, markThreadRead, myThreads } from "./messages";
import { changeCommerce } from "@/lib/commerce/inventory";
import { orderSchema } from "@/lib/commerce/model";
import { dateFormatter } from "@/lib/i18n/calendar";
let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "tibeb-messages-"));
  for (const [key, value] of Object.entries({
    TIBEB_DATA_DIR: directory,
    UPSTASH_REDIS_REST_URL: "",
    UPSTASH_REDIS_REST_TOKEN: "",
    VERCEL: "",
  }))
    vi.stubEnv(key, value);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  await rm(directory, { force: true, recursive: true });
});
it("keeps orders private and preserves unread messages that arrive after the page opened", async () => {
  const buyer = { id: randomUUID(), role: "buyer" } as const,
    staff = {
      id: randomUUID(),
      role: "cooperative_staff",
      cooperativeId: randomUUID(),
    } as const,
    id = randomUUID();
  await changeCommerce((state) => {
    state.orders.push(
      orderSchema.parse({
        id,
        groupId: randomUUID(),
        buyerId: buyer.id,
        requestId: randomUUID(),
        coopId: staff.cooperativeId,
        ref: "tb-" + id.replaceAll("-", ""),
        lines: [
          {
            itemId: "craft",
            unitId: "unit",
            title: "Basket",
            assetAddress: "11111111111111111111111111111111",
            priceMinor: 1000,
            weightGrams: 100,
          },
        ],
        delivery: {
          method: "pickup",
          recipient: "Buyer",
          email: "buyer@example.org",
          phone: "+251911234567",
          address: "",
          notes: "",
          gift: "",
        },
        subtotal: 1000,
        deliveryCost: 0,
        tax: 0,
        total: 1000,
        commission: 50,
        subaccount: randomUUID(),
        payment: "pending",
        status: "placed",
        created: Date.now(),
        code: "123456",
        timeline: [],
      }),
    );
  });
  const first = randomUUID(),
    second = randomUUID();
  await Promise.all([
    sendMessage(buyer, id, first, "When can I collect it?"),
    sendMessage(buyer, id, first, "When can I collect it?"),
  ]);
  expect(await myThreads(staff)).toMatchObject([{ id, unread: 1 }]);
  await sendMessage(buyer, id, second, "I can come tomorrow.");
  await markThreadRead(staff, id, first);
  expect((await viewThread(staff, id)).unread).toBe(1);
  await sendMessage(staff, id, randomUUID(), "Tomorrow works.");
  expect((await viewThread(buyer, id)).unread).toBe(1);
  const outsider = { ...staff, cooperativeId: randomUUID() },
    admin = { id: randomUUID(), role: "admin" } as const;
  for (const user of [outsider, admin]) {
    expect(await myThreads(user)).toEqual([]);
    await expect(
      sendMessage(user, id, randomUUID(), "Hello"),
    ).rejects.toThrow();
    await expect(viewThread(user, id)).rejects.toThrow();
  }
});
it("displays the Ethiopian new year in both supported languages", () => {
  const date = "2024-09-11T12:00:00Z";
  expect(dateFormatter("en", "gregory")(date)).toContain("2024");
  expect(dateFormatter("en", "ethiopic")(date)).toContain("2017");
  expect(dateFormatter("am", "ethiopic")(date)).toContain("2017");
});
