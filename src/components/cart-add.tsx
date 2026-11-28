"use client";
import { useState } from "react";
import { Button, LinkButton } from "./ui";
import { translator, type Locale } from "@/lib/i18n";
import { cartSchema, type Cart } from "@/lib/commerce/model";
const key = "tibeb.cart.v1";
export const cartSnapshot = () => {
  try {
    return localStorage.getItem(key) || "[]";
  } catch {
    return "[]";
  }
};
export function cartRows(snapshot: string): Cart {
  try {
    const data = cartSchema.safeParse(JSON.parse(snapshot));
    return data.success ? data.data : [];
  } catch {
    return [];
  }
}
export function writeCart(cart: Cart) {
  localStorage.setItem(key, JSON.stringify(cart));
  sessionStorage.removeItem("tibeb.checkout.id");
  window.dispatchEvent(new Event("tibeb-cart"));
}
export function watchCart(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener("tibeb-cart", notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener("tibeb-cart", notify);
  };
}
export default function AddToCart({
  itemId,
  locale,
}: {
  itemId: string;
  locale: Locale;
}) {
  const { t } = translator(locale),
    [added, setAdded] = useState(false),
    [error, setError] = useState("");
  function add() {
    try {
      const rows = cartRows(cartSnapshot());
      const row = rows.find((r) => r.itemId === itemId);
      if (row) {
        row.quantity = Math.min(10, row.quantity + 1);
      } else if (rows.length < 12) {
        rows.push({ itemId, quantity: 1 });
      } else {
        setError(
          t(
            "Your cart holds up to 12 different crafts.",
            "በዘንቢልዎ እስከ 12 ዓይነት ምርቶችን መያዝ ይችላሉ።",
          ),
        );
        return;
      }
      writeCart(rows);
      setAdded(true);
    } catch {
      setError(
        t(
          "Allow browser storage to save your cart.",
          "ዘንቢልዎን ለማስቀመጥ የአሳሹን ማከማቻ ይፍቀዱ።",
        ),
      );
    }
  }
  return (
    <div className="actions">
      {added ? (
        <LinkButton href="/cart">{t("Open cart", "ዘንቢል ክፈት")}</LinkButton>
      ) : (
        <Button onClick={add}>{t("Add to cart", "ወደ ዘንቢል ጨምር")}</Button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
