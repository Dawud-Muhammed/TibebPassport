import { getT } from "@/lib/i18n/server";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import CartView from "./view";
import "./style.css";
export default async function CartPage() {
  const [{ locale, t }, user] = await Promise.all([
    getT(),
    currentMarketplaceUser(),
  ]);
  return (
    <main className="commerce-page" lang={locale}>
      <header>
        <h1>{t("Your cart", "የእርስዎ ዘንቢል")}</h1>
      </header>
      <CartView
        locale={locale}
        account={
          user
            ? {
                displayName: user.displayName,
                phone: user.phone,
                email: user.email,
                addresses: user.addresses,
              }
            : null
        }
      />
    </main>
  );
}
