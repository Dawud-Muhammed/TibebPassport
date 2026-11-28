import Link from "next/link";
import { getT } from "@/lib/i18n/server";
import { getCalendar } from "@/lib/i18n/calendar";
import { currentAccount } from "@/lib/identity/session";
import { myThreads } from "@/lib/identity/messages";
import { IdentityPage, Section, AccountLink } from "../account/ui";
export default async function Messages() {
  const [{ locale, t }, user] = await Promise.all([getT(), currentAccount()]);
  const { formatDate } = await getCalendar(locale);
  if (!user)
    return (
      <IdentityPage title={t("Order messages", "የትዕዛዝ መልእክቶች")}>
        <AccountLink href="/account?next=/messages">
          {t("Sign in to open your messages", "መልእክቶችዎን ለመክፈት ይግቡ")}
        </AccountLink>
      </IdentityPage>
    );
  const threads = await myThreads(user);
  return (
    <IdentityPage
      title={t("Order messages", "የትዕዛዝ መልእክቶች")}
      intro={t(
        "Each order has a private conversation between the buyer and the selling cooperative.",
        "እያንዳንዱ ትዕዛዝ በገዢውና በሻጩ ማኅበር መካከል የግል ውይይት አለው።",
      )}
    >
      {threads.length ? (
        <Section title={t("Your conversations", "ውይይቶችዎ")}>
          {threads.map((thread) => (
            <article key={thread.id} className="identity-record">
              <h3>
                <Link href={"/messages/" + thread.id}>{thread.title}</Link>
              </h3>
              <p>
                {thread.id.slice(0, 8)} · {formatDate(thread.at)}{" "}
                {thread.unread > 0 && (
                  <strong className="identity-status">
                    {thread.unread} {t("unread", "ያልተነበቡ")}
                  </strong>
                )}
              </p>
            </article>
          ))}
        </Section>
      ) : (
        <p>
          {t(
            "Your conversations will appear here when you place or receive an order.",
            "ትዕዛዝ ሲሰጡ ወይም ሲቀበሉ ውይይትዎ እዚህ ይታያል።",
          )}
        </p>
      )}
      <AccountLink href="/orders">
        {t("View orders", "ትዕዛዞችን ይመልከቱ")}
      </AccountLink>
    </IdentityPage>
  );
}
