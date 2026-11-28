import "server-only";
import { z } from "zod";
import { getPublicEnv } from "@/lib/env-public";
import { renderOrderMessage } from "@/lib/community/templates";
import { stages } from "./stages";
import { readCommerce, changeCommerce } from "./inventory";
import type { Order } from "./model";

type Channel = "email" | "sms";
function destination(order: Order, channel: Channel) {
  if (
    channel === "email" &&
    process.env.RESEND_API_KEY &&
    process.env.ORDER_EMAIL_FROM
  )
    return order.contacts?.email;
  if (
    channel === "sms" &&
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_MESSAGING_SERVICE_SID
  )
    return order.contacts?.phone;
}
function due(notice: Order["notices"][string] | undefined) {
  return (
    !notice ||
    (notice.status === "retry" &&
      notice.attempts < 4 &&
      Date.now() - notice.at > 300000)
  );
}
export function hasNotices(order: Order) {
  return (["email", "sms"] as const).some(
    (channel) =>
      destination(order, channel) &&
      order.timeline.some((_, i) => due(order.notices[channel + i])),
  );
}
async function send(
  channel: Channel,
  to: string,
  message: string,
  uniqueKey: string,
) {
  const common = {
    method: "POST",
    redirect: "error" as const,
    cache: "no-store" as const,
    signal: AbortSignal.timeout(6500),
  };
  let r: Response;
  if (channel === "email") {
    r = await fetch("https://api.resend.com/emails", {
      ...common,
      headers: {
        authorization: "Bearer " + process.env.RESEND_API_KEY,
        "content-type": "application/json",
        "idempotency-key": uniqueKey,
      },
      body: JSON.stringify({
        from: process.env.ORDER_EMAIL_FROM,
        to: [to],
        subject: "Tibeb Passport",
        text: message,
      }),
    });
  } else {
    const sid = z
      .string()
      .regex(/^AC[\da-f]{32}$/i)
      .parse(process.env.TWILIO_ACCOUNT_SID);
    const messaging = z
      .string()
      .regex(/^MG[\da-f]{32}$/i)
      .parse(process.env.TWILIO_MESSAGING_SERVICE_SID);
    r = await fetch(
      "https://api.twilio.com/2010-04-01/Accounts/" + sid + "/Messages.json",
      {
        ...common,
        headers: {
          authorization:
            "Basic " +
            Buffer.from(sid + ":" + process.env.TWILIO_AUTH_TOKEN).toString(
              "base64",
            ),
          "content-type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          To: to,
          MessagingServiceSid: messaging,
          Body: message,
        }),
      },
    );
  }
  // With an ambiguous response a second SMS may duplicate the first. Only retry a confirmed rejection.
  if (!r.ok)
    return {
      status: r.status === 429 ? ("retry" as const) : ("unknown" as const),
    };
  const id = z
    .object({ id: z.string().optional(), sid: z.string().optional() })
    .parse(await r.json());
  if (!(id.id ?? id.sid)) return { status: "unknown" as const };
  return { status: "accepted" as const, providerId: id.id ?? id.sid };
}
export async function dispatchNotices(id: string) {
  const order = (await readCommerce()).orders.find((o) => o.id === id);
  if (!order?.contacts || !hasNotices(order)) return;
  const { language } = order.contacts;
  for (const [index, entry] of order.timeline.entries()) {
    const fallback = stages[entry.step][language === "am" ? 1 : 0];
    const text = await renderOrderMessage(entry.step, language, fallback);
    const body =
      "Tibeb · " +
      order.id.slice(0, 8) +
      " · " +
      text +
      "\n" +
      getPublicEnv().NEXT_PUBLIC_APP_URL +
      "/orders#o-" +
      order.id;
    for (const channel of ["email", "sms"] as const) {
      const to = destination(order, channel),
        key = channel + index;
      if (!to || !due(order.notices[key])) continue;
      const reserved = await changeCommerce((s) => {
        const o = s.orders.find((x) => x.id === id)!;
        if (!due(o.notices[key])) return false;
        o.notices[key] = {
          status: "sending",
          at: Date.now(),
          attempts: (o.notices[key]?.attempts ?? 0) + 1,
        };
        return true;
      });
      if (!reserved) continue;
      const result = await send(channel, to, body, id + "-" + key).catch(
        () => ({ status: "unknown" as const }),
      );
      await changeCommerce((s) => {
        const o = s.orders.find((x) => x.id === id)!;
        o.notices[key] = { ...o.notices[key]!, ...result, at: Date.now() };
      });
    }
  }
}
