"use client";

import {
  lazy,
  Suspense,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { translator, type Locale } from "@/lib/i18n";
import { Button, Skeleton } from "./ui";

export type PurchaseProps = {
  itemId: string;
  priceEtb: number;
  rate: number;
  bps: number;
  locale: Locale;
  demo?: boolean;
  recoveryOnly?: boolean;
};
const PurchaseDrawer = lazy(() => import("./purchase-drawer"));

const listenForStorage = (notify: () => void) => {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
};
function hasPendingPurchase(itemId: string) {
  try {
    return sessionStorage.getItem("tibeb.pending." + itemId) !== null;
  } catch {
    return false;
  }
}

export function PurchaseButton(props: PurchaseProps) {
  const { t } = translator(props.locale);
  const dialog = useRef<HTMLDialogElement>(null);
  const [initialized, setInitialized] = useState(false);
  const [demo, setDemo] = useState(props.demo ?? false);
  const id = useId();
  const hasPending = useSyncExternalStore(
    listenForStorage,
    () => hasPendingPurchase(props.itemId),
    () => false,
  );
  if (props.recoveryOnly && !hasPending && !initialized) return null;
  const title =
    props.recoveryOnly || hasPending
      ? t("Check this payment", "ይህን ክፍያ አረጋግጥ")
      : t("Buy this scarf", "ይህን ሻርፕ ይግዙ");
  return (
    <>
      <Button
        aria-haspopup="dialog"
        aria-controls={id}
        onClick={() => {
          if (!initialized)
            setDemo(
              Boolean(props.demo) ||
                new URLSearchParams(location.search).get("mode") === "demo",
            );
          setInitialized(true);
          dialog.current?.showModal();
        }}
      >
        {title}
      </Button>
      <dialog
        ref={dialog}
        className="tp-drawer"
        id={id}
        aria-labelledby={id + "-heading"}
      >
        <div className="tp-drawer-heading">
          <h2 id={id + "-heading"}>{title}</h2>
          <Button variant="secondary" onClick={() => dialog.current?.close()}>
            {t("Close", "ዝጋ")}
          </Button>
        </div>
        <div className="tp-drawer-content">
          {initialized && (
            <Suspense
              fallback={
                <Skeleton label={t("Opening checkout", "ግዢውን በመክፈት ላይ")} />
              }
            >
              <PurchaseDrawer {...props} key={props.itemId} demo={demo} />
            </Suspense>
          )}
        </div>
      </dialog>
    </>
  );
}
