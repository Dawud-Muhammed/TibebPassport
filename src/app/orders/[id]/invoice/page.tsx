import { accountEntryPath } from "@/lib/identity/model";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import { readCommerce } from "@/lib/commerce/inventory";
import { canView, etb } from "@/lib/commerce/model";
import { getT } from "@/lib/i18n/server";
import { getCalendar } from "@/lib/i18n/calendar";
import PrintInvoice from "./print";
import "../../../cart/style.css";
export default async function InvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [{ id }, user, { locale, t }] = await Promise.all([
    params,
    currentMarketplaceUser(),
    getT(),
  ]);
  if (!z.uuid().safeParse(id).success) notFound();
  if (!user) redirect(accountEntryPath("login", `/orders/${id}/invoice`));
  const order = (await readCommerce()).orders.find(
    (o) => o.id === id && o.providerRef && canView(user, o),
  );
  if (!order) notFound();
  const { formatDate } = await getCalendar(locale);
  return (
    <main className="commerce-page invoice-page" lang={locale}>
      <div className="actions no-print">
        <a href={"/orders#o-" + id}>{t("Back to orders", "ወደ ትዕዛዞች ተመለስ")}</a>
        <PrintInvoice label={t("Print invoice", "ደረሰኝ አትም")} />
      </div>
      <article className="order-sheet invoice">
        <header>
          <p>Tibeb Passport</p>
          <h1>{t("Test invoice", "የሙከራ ደረሰኝ")}</h1>
          <p>
            {t(
              "Sample document for a Chapa test payment.",
              "ለቻፓ የሙከራ ክፍያ የተዘጋጀ የናሙና ሰነድ።",
            )}
          </p>
        </header>
        <div className="invoice-parties">
          <section>
            <h2>{t("Seller", "ሻጭ")}</h2>
            <p>
              {order.invoiceSeller?.businessName ??
                order.coopName ??
                order.coopId}
            </p>
            {order.invoiceSeller && (
              <p>
                {t("Tax number", "የግብር መለያ")}{" "}
                <strong>{order.invoiceSeller.taxNumber}</strong>
              </p>
            )}
          </section>
          <section>
            <h2>{t("Customer", "ደንበኛ")}</h2>
            <p>{order.delivery.recipient}</p>
            <p>
              {order.delivery.method === "pickup"
                ? order.pickupPoint
                : [
                    order.delivery.address,
                    order.delivery.city,
                    order.destination?.region,
                    order.destination?.countryCode,
                  ]
                    .filter(Boolean)
                    .join(", ")}
            </p>
          </section>
        </div>
        <dl className="invoice-meta">
          <dt>{t("Order reference", "የትዕዛዝ መለያ")}</dt>
          <dd>{order.id}</dd>
          <dt>{t("Chapa reference", "የቻፓ መለያ")}</dt>
          <dd>{order.providerRef}</dd>
          <dt>{t("Payment date", "የክፍያ ቀን")}</dt>
          <dd>{formatDate(order.paidAt ?? order.created, true)} EAT</dd>
        </dl>
        <ul className="order-items">
          {order.lines.map((l) => (
            <li key={l.unitId}>
              <span>{l.title}</span>
              <strong>{etb(l.priceMinor)}</strong>
            </li>
          ))}
        </ul>
        <dl className="price-summary">
          <dt>{t("Crafts", "ዕቃዎች")}</dt>
          <dd>{etb(order.subtotal)}</dd>
          <dt>{t("Delivery", "ማድረሻ")}</dt>
          <dd>{etb(order.deliveryCost)}</dd>
          <dt>
            {t("Test tax on crafts", "በምርቶች ላይ የሙከራ ግብር")} (
            {(order.invoiceSeller?.taxBps ?? 0) / 100}%)
          </dt>
          <dd>{etb(order.tax)}</dd>
          <dt>
            <strong>{t("Total", "ጠቅላላ")}</strong>
          </dt>
          <dd>
            <strong>{etb(order.total)}</strong>
          </dd>
          {order.payment === "refunded" && (
            <>
              <dt>{t("Verified refund", "የተረጋገጠ ተመላሽ ክፍያ")}</dt>
              <dd>{etb(order.total)}</dd>
            </>
          )}
        </dl>
      </article>
    </main>
  );
}
