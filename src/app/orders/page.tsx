import { getT } from "@/lib/i18n/server";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { readCommerce } from "@/lib/commerce/inventory";
import { canView, isStaff, canManage, etb } from "@/lib/commerce/model";
import { LinkButton } from "@/components/ui";
import { ClaimButton, OrderAction, CheckReturn } from "./actions";
import "../cart/style.css";
import { getCalendar } from "@/lib/i18n/calendar";
import { stages } from "@/lib/commerce/stages";
export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ returned?: string }>;
}) {
  const [{ locale, t }, user, params] = await Promise.all([
    getT(),
    currentMarketplaceUser(),
    searchParams,
  ]);
  const visible = user
    ? (await readCommerce()).orders
        .filter((o) => canView(user, o))
        .sort((a, b) => b.created - a.created)
    : [];
  const name = (key: keyof typeof stages) =>
    stages[key][locale === "am" ? 1 : 0];
  const { formatDate } = await getCalendar(locale);
  const when = (time: number) => formatDate(new Date(time).toISOString(), true);
  return (
    <main className="commerce-page" lang={locale}>
      <header>
        <h1>{t("Orders", "ትዕዛዞች")}</h1>
      </header>
      {!user ? (
        <section className="order-sheet">
          <p>
            {t(
              "Sign in to see your orders and receipts.",
              "ትዕዛዞችዎንና ደረሰኞችዎን ለማየት ይግቡ።",
            )}
          </p>
          <div className="actions">
            <LinkButton href="/account/login?next=/orders">
              {t("Log in", "ይግቡ")}
            </LinkButton>
            <LinkButton
              href="/account/register?next=/orders"
              variant="secondary"
            >
              {t("Create an account", "መለያ ይፍጠሩ")}
            </LinkButton>
          </div>
        </section>
      ) : !visible.length ? (
        <section className="order-sheet">
          <h2>{t("No orders yet", "እስካሁን ትዕዛዝ የለም")}</h2>
          <LinkButton href="/shop">
            {t("Browse crafts", "ምርቶችን ይመልከቱ")}
          </LinkButton>
        </section>
      ) : (
        <>
          {params.returned &&
            visible.some(
              (o) => o.id === params.returned && o.buyerId === user.id,
            ) && <CheckReturn id={params.returned} locale={locale} />}
          {visible.map((order) => {
            const buyer = order.buyerId === user.id,
              staff = isStaff(user, order),
              manage = canManage(user);
            const action = (
              a: React.ComponentProps<typeof OrderAction>["action"],
              label: string,
              prompt?: string,
            ) => (
              <OrderAction
                id={order.id}
                action={a}
                international={
                  a === "ship" &&
                  !!order.destination &&
                  order.destination.countryCode !== "ET"
                }
                label={label}
                prompt={prompt}
                locale={locale}
              />
            );
            return (
              <article
                id={"o-" + order.id}
                className="order-sheet"
                key={order.id}
              >
                <div className="order-title">
                  <div>
                    <p>
                      {order.coopName && <>{order.coopName} · </>}
                      {t("Test order", "የሙከራ ትዕዛዝ")} · {order.id.slice(0, 8)}
                    </p>
                    <h2>
                      {name(
                        order.status === "placed"
                          ? order.payment
                          : order.status,
                      )}
                    </h2>
                  </div>
                  <strong>{etb(order.total)}</strong>
                </div>
                <ul className="order-items">
                  {order.lines.map((l) => (
                    <li key={l.unitId}>
                      <a href={"/p/" + l.assetAddress}>{l.title}</a>
                      <span>{etb(l.priceMinor)}</span>
                      {buyer &&
                        order.status === "delivered" &&
                        (order.transfers[l.unitId] ? (
                          order.claims[l.unitId]?.confirmed ? (
                            <b>{t("Moved to your wallet", "ወደ ቦርሳዎ ተዛውሯል")}</b>
                          ) : (
                            <ClaimButton
                              id={order.id}
                              unitId={l.unitId}
                              locale={locale}
                            />
                          )
                        ) : (
                          <em>
                            {t(
                              "Passport transfer pending",
                              "የፓስፖርት ዝውውር እየተጠበቀ ነው",
                            )}
                          </em>
                        ))}
                    </li>
                  ))}
                </ul>
                <dl className="price-summary">
                  <dt>{t("Crafts", "ምርቶች")}</dt>
                  <dd>{etb(order.subtotal)}</dd>
                  <dt>{t("Delivery", "ማድረሻ")}</dt>
                  <dd>{etb(order.deliveryCost)}</dd>
                  <dt>{t("Test tax", "የሙከራ ግብር")}</dt>
                  <dd>{etb(order.tax)}</dd>
                  {(staff || manage) && (
                    <>
                      <dt>{t("Tibeb commission", "የጥበብ ድርሻ")}</dt>
                      <dd>{etb(order.commission)}</dd>
                      <dt>
                        {t(
                          "Cooperative share before provider fees",
                          "ከክፍያ አቅራቢው ክፍያ በፊት የማኅበሩ ድርሻ",
                        )}
                      </dt>
                      <dd>{etb(order.total - order.commission)}</dd>
                    </>
                  )}
                </dl>
                {order.paymentReview && (
                  <p role="status">
                    {t(
                      "Chapa has flagged this payment for review.",
                      "ይህ ክፍያ በቻፓ ግምገማ ላይ ነው።",
                    )}
                  </p>
                )}
                {order.refundPending && (
                  <p role="status">
                    <b>
                      {order.refundReversed
                        ? t(
                            "The refund needs support review.",
                            "ተመላሽ ክፍያው የድጋፍ ቡድን ግምገማ ይፈልጋል።",
                          )
                        : name("refund_requested")}
                    </b>
                  </p>
                )}
                {manage &&
                  order.refundPending &&
                  (!order.refundRef || order.refundReversed) &&
                  action(
                    "recover_refund",
                    t("Verify refund reference", "የተመላሽ ክፍያ መለያን አረጋግጥ"),
                    t(
                      "Refund ID from the Chapa dashboard",
                      "በቻፓ ላይ የሚገኘው የተመላሽ ክፍያ መለያ",
                    ),
                  )}
                {buyer && order.payment === "pending" && (
                  <p>
                    {t(
                      "Use Chapa’s test details at checkout.",
                      "በክፍያ ወቅት የቻፓን የሙከራ መረጃ ይጠቀሙ።",
                    )}{" "}
                    <a href="https://developer.chapa.co/test/testing-mobile">
                      {t("Test phone numbers", "የሙከራ ስልክ ቁጥሮች")}
                    </a>{" "}
                    ·{" "}
                    <a href="https://developer.chapa.co/test/testing-cards">
                      {t("Test cards", "የሙከራ ካርዶች")}
                    </a>
                  </p>
                )}
                {order.providerRef && (
                  <a href={"/orders/" + order.id + "/invoice"}>
                    {t(
                      "View or print test invoice",
                      "የሙከራ ደረሰኙን ይመልከቱ ወይም ያትሙ",
                    )}
                  </a>
                )}
                {order.providerRef && (
                  <p>
                    {t("Chapa receipt reference", "የቻፓ ደረሰኝ መለያ")}{" "}
                    <code>{order.providerRef}</code> · {name(order.payment)}
                  </p>
                )}
                {order.status === "paid" && order.paidAt && (
                  <p>
                    {t("Accept by", "የመቀበያ ገደብ")}{" "}
                    {when(order.paidAt + 48 * 3600000)} (EAT)
                  </p>
                )}
                <details>
                  <summary>{t("Delivery details", "የማድረሻ ዝርዝር")}</summary>
                  <p>
                    {order.delivery.recipient} · {order.delivery.phone}
                  </p>
                  <p>
                    {order.delivery.method === "pickup"
                      ? (order.pickupPoint ??
                        t("Collect at the cooperative", "ከማኅበሩ ይውሰዱ"))
                      : [
                          order.delivery.address,
                          order.delivery.city,
                          order.destination?.region,
                          order.destination?.countryCode,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                  </p>
                  {order.delivery.notes && <p>{order.delivery.notes}</p>}
                  {order.delivery.gift && (
                    <p>
                      {t("Gift message", "የስጦታ መልእክት")} · {order.delivery.gift}
                    </p>
                  )}
                </details>
                {order.customs && (
                  <details>
                    <summary>{t("Shipping documents", "የጭነት ሰነዶች")}</summary>
                    <dl>
                      <dt>{t("Carrier", "የጭነት አቅራቢ")}</dt>
                      <dd>{order.customs.carrier}</dd>
                      <dt>{t("Customs declaration", "የጉምሩክ ማስታወቂያ")}</dt>
                      <dd>{order.customs.declaration}</dd>
                      <dt>{t("Certificate of origin", "የመነሻ ሀገር ማረጋገጫ")}</dt>
                      <dd>{order.customs.originCertificate}</dd>
                    </dl>
                  </details>
                )}
                {order.tracking && (
                  <p>
                    {t("Tracking or pickup reference", "የጭነት ወይም የመውሰጃ መለያ")}{" "}
                    <b>{order.tracking}</b>
                  </p>
                )}
                {buyer && order.status === "shipped" && (
                  <p>
                    {t(
                      "Give this code only when you receive the craft.",
                      "ዕቃውን ሲቀበሉ ብቻ ይህን ኮድ ይስጡ።",
                    )}{" "}
                    <b className="mono">{order.code}</b>
                  </p>
                )}
                {(buyer || staff) && (
                  <a href={"/messages/" + order.id}>
                    {t("Order messages", "የትዕዛዝ መልእክቶች")}
                  </a>
                )}
                <div className="order-buttons">
                  {buyer &&
                    order.payment === "pending" &&
                    action("pay", t("Pay with Chapa · test", "በቻፓ ክፈል · ሙከራ"))}
                  {buyer &&
                    order.payment === "pending" &&
                    action(
                      "cancel",
                      t("Cancel unpaid order", "ያልተከፈለ ትዕዛዝ ሰርዝ"),
                    )}
                  {action("refresh", t("Check status", "ሁኔታውን አረጋግጥ"))}
                  {staff &&
                    order.status === "paid" &&
                    action("accept", t("Accept order", "ትዕዛዙን ተቀበል"))}
                  {staff &&
                    order.status === "accepted" &&
                    action("pack", t("Mark as packed", "እንደታሸገ መዝግብ"))}
                  {staff &&
                    order.status === "packed" &&
                    action(
                      "ship",
                      t("Mark ready", "ዝግጁ መሆኑን መዝግብ"),
                      t(
                        "Tracking number or pickup reference",
                        "የጭነት ወይም የመውሰጃ መለያ",
                      ),
                    )}
                  {staff &&
                    order.status === "shipped" &&
                    action(
                      "deliver",
                      t("Record delivery", "ርክክቡን መዝግብ"),
                      t("Buyer's delivery code", "የገዢው መቀበያ ኮድ"),
                    )}
                  {buyer &&
                    order.status === "shipped" &&
                    action("confirm", t("I received my craft", "ዕቃዬን ተቀብያለሁ"))}
                </div>
                <details>
                  <summary>{t("Order history", "የትዕዛዝ ታሪክ")}</summary>
                  <ol className="order-history">
                    {order.timeline.map((e, i) => (
                      <li key={i}>
                        <strong>{name(e.step)}</strong>
                        <span>{when(e.at)} EAT</span>
                      </li>
                    ))}
                  </ol>
                </details>
                {order.dispute && (
                  <section>
                    <h3>{t("Order issue", "የትዕዛዝ ችግር")}</h3>
                    <p>{order.dispute.buyerNote}</p>
                    {order.dispute.sellerNote && (
                      <p>{order.dispute.sellerNote}</p>
                    )}
                    {order.dispute.resolution && (
                      <p>{order.dispute.resolution}</p>
                    )}
                  </section>
                )}
                {order.payment === "paid" &&
                  ((buyer && !order.dispute) ||
                    (order.dispute &&
                      !order.dispute.resolution &&
                      (staff || manage))) && (
                    <details>
                      <summary>
                        {t("Help with this order", "የትዕዛዝ እርዳታ")}
                      </summary>
                      {buyer &&
                        !order.dispute &&
                        action(
                          "dispute",
                          t("Report an issue", "ችግር አሳውቅ"),
                          t("Describe what happened", "ምን እንደተፈጠረ ይግለጹ"),
                        )}
                      {staff &&
                        order.dispute &&
                        action(
                          "respond",
                          t("Save response", "ምላሽ አስቀምጥ"),
                          t("Cooperative response", "የማኅበሩ ምላሽ"),
                        )}
                      {manage && order.dispute && (
                        <>
                          {action(
                            "resolve",
                            t("Resolve issue", "ችግሩን ፍታ"),
                            t("Resolution details", "የውሳኔ ዝርዝር"),
                          )}
                          {order.status !== "delivered" &&
                            action(
                              "refund",
                              t(
                                "Request full test refund",
                                "ሙሉ የሙከራ ተመላሽ ክፍያ ጠይቅ",
                              ),
                              t("Reason", "ምክንያት"),
                            )}
                        </>
                      )}
                    </details>
                  )}
              </article>
            );
          })}
          <form className="order-action" action="/api/commerce/statement">
            <label>
              {t("Monthly test statement", "ወርሃዊ የሙከራ መግለጫ")}
              <input
                type="month"
                name="month"
                required
                defaultValue={new Date().toISOString().slice(0, 7)}
              />
            </label>
            <button className="tp-button tp-secondary">
              {t("Download CSV", "CSV አውርድ")}
            </button>
          </form>
        </>
      )}
    </main>
  );
}
