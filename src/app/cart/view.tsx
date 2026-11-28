"use client";
import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { DocumentImage } from "@/components/document-image";
import { z } from "zod";
import { useRouter } from "next/navigation";
import { Button, LinkButton } from "@/components/ui";
import {
  cartRows,
  cartSnapshot,
  watchCart,
  writeCart,
} from "@/components/cart-add";
import { translator, type Locale } from "@/lib/i18n";
import {
  zoneSchema,
  zoneCost,
  taxCost,
  type Zone,
} from "@/lib/commerce/delivery-rates";
import { etb } from "@/lib/commerce/model";
type Address = {
  id: string;
  label: string;
  recipient: string;
  line: string;
  city: string;
  phone: string;
};
type Account = {
  displayName: string;
  phone?: string;
  email?: string;
  addresses: Address[];
};
const quoteSchema = z.object({
  lines: z.array(
    z.object({
      itemId: z.string(),
      title: z.string().nullable(),
      coopName: z.string().nullable(),
      image: z.string().nullable(),
      coopId: z.string().nullable(),
      quantity: z.int(),
      available: z.int(),
      priceMinor: z.int(),
      weightGrams: z.int(),
      ready: z.boolean(),
      pickup: z.string().nullable(),
      zones: z.array(zoneSchema),
      taxBps: z.int(),
    }),
  ),
});
const empty = () => "[]";
export default function CartView({
  locale,
  account,
}: {
  locale: Locale;
  account: Account | null;
}) {
  const router = useRouter();
  const { t } = translator(locale),
    snapshot = useSyncExternalStore(watchCart, cartSnapshot, empty),
    cart = useMemo(() => cartRows(snapshot), [snapshot]);
  const [quote, setQuote] = useState<{
      forCart: string;
      lines: z.infer<typeof quoteSchema>["lines"];
    } | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [preference, setMethod] = useState("addis"),
    [addressId, setAddressId] = useState("");
  const address = account?.addresses.find((a) => a.id === addressId);
  useEffect(() => {
    if (!cart.length) return;
    const controller = new AbortController();
    fetch("/api/commerce/cart", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(cart),
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const q = quoteSchema.parse(await r.json());
        setQuote({ forCart: snapshot, lines: q.lines });
        setError("");
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError(
            t(
              "We could not load your cart. Refresh this page to try again.",
              "ዘንቢሉን መጫን አልተቻለም። ገጹን ያድሱ።",
            ),
          );
      });
    return () => controller.abort();
    // The translator is derived solely from the current locale.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, snapshot, locale]);
  const lines = quote?.forCart === snapshot ? quote.lines : [],
    groups = new Map<
      string,
      { grams: number; subtotal: number; zones: Zone[]; taxBps: number }
    >();
  for (const row of lines) {
    if (!row.coopId) continue;
    const group = groups.get(row.coopId) ?? {
      grams: 0,
      subtotal: 0,
      zones: row.zones,
      taxBps: row.taxBps,
    };
    group.grams += row.quantity * row.weightGrams;
    group.subtotal += row.quantity * row.priceMinor;
    groups.set(row.coopId, group);
  }
  const parcels = [...groups.values()];
  const routes = (parcels[0]?.zones ?? []).filter((zone) =>
    parcels.every((p) =>
      p.zones.some(
        (z) =>
          z.id === zone.id &&
          z.countryCode === zone.countryCode &&
          z.region === zone.region &&
          z.maxGrams >= p.grams,
      ),
    ),
  );
  const pickup = lines.length > 0 && lines.every((l) => l.pickup);
  const method =
    (preference === "pickup" && pickup) ||
    routes.some((z) => z.id === preference)
      ? preference
      : (routes[0]?.id ?? (pickup ? "pickup" : ""));
  const zone = routes.find((z) => z.id === method);
  const subtotal = parcels.reduce((n, p) => n + p.subtotal, 0),
    tax = parcels.reduce((n, p) => n + taxCost(p.subtotal, p.taxBps), 0);
  const shipping = zone
    ? parcels.reduce(
        (n, p) =>
          n +
          zoneCost(
            p.zones.find((z) => z.id === method)!,
            p.grams,
          ),
        0,
      )
    : 0;
  const ready =
    !!method &&
    lines.length === cart.length &&
    lines.every((r) => r.ready && r.available >= r.quantity);
  async function checkout(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!account || !ready || busy) return;
    setBusy(true);
    setError("");
    try {
      const fields = new FormData(e.currentTarget);
      let requestId = sessionStorage.getItem("tibeb.checkout.id");
      if (!requestId) {
        requestId = crypto.randomUUID();
        sessionStorage.setItem("tibeb.checkout.id", requestId);
      }
      const response = await fetch("/api/commerce/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          cart,
          requestId,
          expectedTotal: subtotal + tax + shipping,
          delivery: {
            ...Object.fromEntries(fields),
            notify: fields.has("notify"),
          },
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error?.message || "Checkout unavailable.");
      writeCart([]);
      router.push("/orders");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("Please try again.", "ደግመው ይሞክሩ።"),
      );
      setBusy(false);
    }
  }
  if (!cart.length)
    return (
      <section className="order-sheet">
        <h2>{t("Your cart is empty", "ዘንቢልዎ ባዶ ነው")}</h2>
        <LinkButton href="/shop">
          {t("Browse crafts", "ምርቶችን ይመልከቱ")}
        </LinkButton>
      </section>
    );
  return (
    <div className="checkout-layout">
      <section className="order-sheet">
        <h2>{t("Your crafts", "የመረጧቸው ዕቃዎች")}</h2>
        {cart.map((row) => {
          const line = lines.find((l) => l.itemId === row.itemId);
          return (
            <article className="basket-line" key={row.itemId}>
              {line?.image && (
                <DocumentImage
                  src={line.image}
                  width={96}
                  height={96}
                  alt=""
                  className="basket-photo"
                />
              )}
              <div>
                <strong>
                  {line?.title ??
                    (line
                      ? t("Unavailable craft", "የማይገኝ ምርት")
                      : t("Loading craft…", "በመጫን ላይ…"))}
                </strong>
                {line && (
                  <p>
                    {line.coopName && <>{line.coopName} · </>}
                    {etb(line.priceMinor)} · {line.available}{" "}
                    {t("available", "ይገኛሉ")}
                  </p>
                )}
              </div>
              <label>
                {t("Quantity", "ብዛት")}{" "}
                <select
                  value={row.quantity}
                  onChange={(e) =>
                    writeCart(
                      cart.map((r) =>
                        r.itemId === row.itemId
                          ? { ...r, quantity: Number(e.target.value) }
                          : r,
                      ),
                    )
                  }
                >
                  {Array.from(
                    {
                      length: Math.max(
                        row.quantity,
                        Math.min(10, line?.available ?? 1),
                      ),
                    },
                    (_, i) => (
                      <option key={i + 1}>{i + 1}</option>
                    ),
                  )}
                </select>
              </label>
              <Button
                variant="quiet"
                onClick={() =>
                  writeCart(cart.filter((r) => r.itemId !== row.itemId))
                }
              >
                {t("Remove", "አስወግድ")}
              </Button>
            </article>
          );
        })}
      </section>
      <form className="order-sheet commerce-form" onSubmit={checkout}>
        <h2>{t("Test checkout", "የሙከራ ክፍያ")}</h2>
        <p>
          {t(
            "Each cooperative has its own test payment. No real money is collected and no parcel is booked.",
            "ለእያንዳንዱ ማኅበር የተለየ የሙከራ ክፍያ አለው። እውነተኛ ክፍያ ወይም ጭነት የለም።",
          )}
        </p>
        {account?.addresses.length ? (
          <label>
            {t("Saved address", "የተቀመጠ አድራሻ")}
            <select
              value={addressId}
              onChange={(e) => setAddressId(e.target.value)}
            >
              <option value="">{t("Enter details", "አድራሻ ያስገቡ")}</option>
              {account.addresses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.label}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        {account && (
          <>
            <div className="commerce-fields" key={addressId}>
              <label>
                {t("Recipient name", "የተቀባይ ስም")}
                <input
                  name="recipient"
                  required
                  minLength={2}
                  maxLength={90}
                  autoComplete="name"
                  defaultValue={address?.recipient ?? account?.displayName}
                />
              </label>
              <label>
                {t("Phone", "ስልክ")}
                <input
                  name="phone"
                  type="tel"
                  required
                  minLength={8}
                  maxLength={22}
                  autoComplete="tel"
                  defaultValue={address?.phone ?? account?.phone}
                />
              </label>
            </div>
            <label>
              {t("Email for the receipt", "ለደረሰኝ ኢሜይል")}
              <input
                name="email"
                autoComplete="email"
                type="email"
                maxLength={200}
                required
                defaultValue={account?.email}
              />
            </label>
          </>
        )}
        <label>
          {t("Delivery", "ማድረሻ")}
          <select
            name="method"
            value={method}
            onChange={(e) => setMethod(e.target.value)}
          >
            {!method && (
              <option value="">
                {t("No delivery route available", "የማድረሻ አገልግሎት አይገኝም")}
              </option>
            )}
            {pickup && (
              <option value="pickup">
                {t("Cooperative pickup · free", "ከማኅበሩ መውሰድ · በነጻ")}
              </option>
            )}
            {routes.map((option) => (
              <option value={option.id} key={option.id}>
                {option.label[locale]} · {option.countryCode}
              </option>
            ))}
          </select>
        </label>
        {method === "pickup" && (
          <ul>
            {[...new Set(lines.map((l) => l.pickup))].map((address) => (
              <li key={address}>{address}</li>
            ))}
          </ul>
        )}
        {account && (
          <>
            {zone ? (
              <>
                <p>
                  {zone.region} · {zone.countryCode}
                </p>
                <input name="region" type="hidden" value={zone.region} />
                <input name="country" type="hidden" value={zone.countryCode} />
                <label>
                  {t("City or town", "ከተማ")}
                  <input
                    key={addressId + "-city"}
                    name="city"
                    maxLength={90}
                    required
                    defaultValue={address?.city}
                    autoComplete="address-level2"
                  />
                </label>
                <label>
                  {t("Street and neighbourhood", "መንገድና ሰፈር")}
                  <input
                    key={addressId}
                    name="address"
                    required
                    minLength={5}
                    maxLength={350}
                    defaultValue={address?.line}
                  />
                </label>
              </>
            ) : (
              <input name="address" type="hidden" value="" />
            )}
            <label>
              {t("Delivery notes (optional)", "የማድረሻ ማስታወሻ (አማራጭ)")}
              <input name="notes" maxLength={350} />
            </label>
            <label>
              {t("Gift message (optional)", "የስጦታ መልእክት (አማራጭ)")}
              <input name="gift" maxLength={350} />
            </label>
          </>
        )}
        {account && (account.email || account.phone) && (
          <label className="notice-check">
            <input type="checkbox" name="notify" />
            {t(
              "Send order updates to my verified contact details when email or SMS is available.",
              "ኢሜይል ወይም ኤስኤምኤስ ሲገኝ የትዕዛዜን ሁኔታ ባረጋገጥኳቸው አድራሻዎች ይላኩልኝ።",
            )}
          </label>
        )}
        <dl className="price-summary">
          <dt>{t("Crafts", "ዕቃዎች")}</dt>
          <dd>{etb(subtotal)}</dd>
          <dt>{t("Delivery", "ማድረሻ")}</dt>
          <dd>{etb(shipping)}</dd>
          <dt>{t("Test tax", "የሙከራ ግብር")}</dt>
          <dd>{etb(tax)}</dd>
          <dt>
            <b>{t("Total", "ጠቅላላ")}</b>
          </dt>
          <dd>
            <b>{etb(subtotal + shipping + tax)}</b>
          </dd>
        </dl>
        {lines.length > 0 && !ready && (
          <p role="status">
            {t(
              "Checkout is unavailable for one or more crafts. Your cart is saved.",
              "ለአንዳንድ ዕቃዎች ክፍያ አይገኝም። ዘንቢልዎ ተቀምጧል።",
            )}
          </p>
        )}
        {account ? (
          <Button type="submit" disabled={!ready || busy}>
            {busy
              ? t("Preparing orders…", "በማዘጋጀት ላይ…")
              : t("Continue to payment", "ወደ ክፍያ ቀጥል")}
          </Button>
        ) : (
          <div className="actions">
            <LinkButton href="/account/login?next=/cart">
              {t("Log in to check out", "ለመክፈል ይግቡ")}
            </LinkButton>
            <LinkButton href="/account/register?next=/cart" variant="secondary">
              {t("Create an account", "መለያ ይፍጠሩ")}
            </LinkButton>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </form>
    </div>
  );
}
