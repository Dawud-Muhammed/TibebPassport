import "server-only";
import { z } from "zod";
import { readCommerce } from "@/lib/commerce/inventory";
import { isStaff, type Order } from "@/lib/commerce/model";
import {
  readPrivateState,
  updatePrivateState,
} from "@/lib/store/private-state";
import { privateRecordKey } from "./private-key";
import { requireThat, type Account } from "./model";
const message = z.object({
  id: z.uuid(),
  sender: z.uuid(),
  side: z.enum(["buyer", "cooperative"]),
  body: z.string().trim().min(1).max(1200),
  at: z.number(),
});
const threadSchema = z.object({
  messages: z.array(message),
  seen: z.record(z.uuid(), z.int().nonnegative()),
});
type Thread = z.infer<typeof threadSchema>;
const emptyThread = (): Thread => ({ messages: [], seen: {} });
const threadKey = (id: string) => privateRecordKey("thread", id);
const readThread = (id: string) =>
  readPrivateState(threadKey(id), threadSchema, emptyThread);
type Participant = Pick<Account, "id" | "role" | "cooperativeId">;
export const threadParticipant = (u: Participant, o: Order) =>
  u.id === o.buyerId || isStaff(u, o);
const sideOf = (u: Participant, o: Order) =>
  u.id === o.buyerId ? "buyer" : "cooperative";
function unread(thread: Thread, user: Participant, order: Order) {
  return thread.messages
    .slice(thread.seen[user.id] ?? 0)
    .filter((m) => m.side !== sideOf(user, order)).length;
}
async function myOrder(id: unknown, user: Participant) {
  const parsed = z.uuid().parse(id),
    order = (await readCommerce()).orders.find(
      (o) => o.id === parsed && threadParticipant(user, o),
    );
  requireThat(
    order,
    "This conversation is available to the buyer and the selling cooperative.",
    "ውይይቱን ማየት የሚችሉት ገዢውና ሻጩ ማኅበር ብቻ ናቸው።",
  );
  return order;
}
export async function myThreads(user: Participant) {
  const orders = (await readCommerce()).orders.filter((o) =>
    threadParticipant(user, o),
  );
  const list = await Promise.all(
    orders.map(async (o) => {
      const thread = await readThread(o.id);
      return {
        id: o.id,
        title: o.lines.map((l) => l.title).join(", "),
        unread: unread(thread, user, o),
        at: thread.messages.at(-1)?.at ?? o.created,
      };
    }),
  );
  return list.sort((a, b) => b.at - a.at);
}
export async function viewThread(user: Participant, id: unknown) {
  const order = await myOrder(id, user),
    thread = await readThread(order.id);
  return {
    orderId: order.id,
    title: order.lines.map((l) => l.title).join(", "),
    messages: thread.messages,
    unread: unread(thread, user, order),
  };
}
export async function sendMessage(
  user: Participant,
  id: unknown,
  requestId: unknown,
  body: unknown,
) {
  const order = await myOrder(id, user);
  const incoming = message.parse({
    id: requestId,
    sender: user.id,
    side: sideOf(user, order),
    body,
    at: Date.now(),
  });
  await updatePrivateState(
    threadKey(order.id),
    threadSchema,
    emptyThread,
    (thread) => {
      const previous = thread.messages.find((m) => m.id === incoming.id);
      if (previous) {
        requireThat(
          previous.sender === user.id && previous.body === incoming.body,
          "Refresh the conversation and send your message again.",
          "ውይይቱን ያድሱና መልእክቱን ደግመው ይላኩ።",
        );
        return;
      }
      requireThat(
        thread.messages.filter(
          (m) => m.sender === user.id && m.at > incoming.at - 3600_000,
        ).length < 30,
        "Too many messages were sent in this conversation. Please try again later.",
        "በዚህ ውይይት ብዙ መልእክቶች ተልከዋል። ቆይተው ይሞክሩ።",
      );
      thread.messages.push(incoming);
    },
  );
}
export async function markThreadRead(
  user: Participant,
  id: unknown,
  lastSeen: unknown,
) {
  const order = await myOrder(id, user),
    last = z.uuid().parse(lastSeen);
  await updatePrivateState(
    threadKey(order.id),
    threadSchema,
    emptyThread,
    (thread) => {
      const count = thread.messages.findIndex((m) => m.id === last) + 1;
      thread.seen[user.id] = Math.max(thread.seen[user.id] ?? 0, count);
    },
  );
}
