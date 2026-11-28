import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { getT } from "@/lib/i18n/server";
import { getCalendar } from "@/lib/i18n/calendar";
import { currentAccount } from "@/lib/identity/session";
import { IdentityError } from "@/lib/identity/model";
import { viewThread } from "@/lib/identity/messages";
import { IdentityPage, Section, AccountLink } from "../../account/ui";
import { AccountForm } from "../../account/form";
export default async function ThreadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, user, { locale, t }] = await Promise.all([
    params,
    currentAccount(),
    getT(),
  ]);
  if (!z.uuid().safeParse(id).success) notFound();
  if (!user) redirect("/account?next=/messages/" + id);
  const thread = await viewThread(user, id).catch((err) => {
    if (err instanceof IdentityError) notFound();
    throw err;
  });
  const { formatDate } = await getCalendar(locale),
    last = thread.messages.at(-1);
  return (
    <IdentityPage
      title={thread.title}
      intro={t("Order conversation", "የትዕዛዝ ውይይት") + " · " + id.slice(0, 8)}
    >
      <div className="identity-links">
        <AccountLink href="/messages">
          {t("All conversations", "ሁሉም ውይይቶች")}
        </AccountLink>
        <AccountLink href={"/orders#o-" + id}>
          {t("View order", "ትዕዛዙን ተመልከት")}
        </AccountLink>
      </div>
      <Section title={t("Messages", "መልእክቶች")}>
        {!last && (
          <p>
            {t(
              "Start a conversation about this order.",
              "ስለዚህ ትዕዛዝ ውይይት ይጀምሩ።",
            )}
          </p>
        )}
        {thread.messages.map((m) => (
          <article key={m.id} className="identity-record">
            <b>
              {m.sender === user.id
                ? t("You", "እርስዎ")
                : m.side === "buyer"
                  ? t("Buyer", "ገዢ")
                  : t("Cooperative", "ማኅበር")}
            </b>{" "}
            ·{" "}
            <time dateTime={new Date(m.at).toISOString()}>
              {formatDate(m.at, true)}
            </time>
            <p className="identity-address">{m.body}</p>
          </article>
        ))}
        {thread.unread > 0 && last && (
          <AccountForm
            task="messageRead"
            button={t("Mark as read", "እንደተነበበ ምልክት አድርግ")}
            secondary
          >
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="last" value={last.id} />
          </AccountForm>
        )}
        <AccountForm task="messageSend" button={t("Send message", "መልእክት ላክ")}>
          <input type="hidden" name="id" value={id} />
          <input type="hidden" name="requestId" value={randomUUID()} />
          <label className="identity-field">
            {t("Your message", "መልእክትዎ")}
            <textarea name="body" required maxLength={1200} rows={3} />
          </label>
        </AccountForm>
      </Section>
    </IdentityPage>
  );
}
