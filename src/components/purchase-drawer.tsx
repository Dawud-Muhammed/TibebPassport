"use client";

import { useRef, useState } from "react";
import { priceBreakdown } from "@/lib/domain/pricing";
import { translator } from "@/lib/i18n";
import { explorerAddress, explorerTx } from "@/lib/solana/explorer";
import type { PurchaseProps } from "./purchase-button";
import {
  canRetrySamePayment,
  confirmedSchema,
  errorCode,
  pendingSchema,
  preparedSchema,
  purchaseMessage,
  purchasePost,
  readPending,
  rememberPurchase,
  type ConfirmedPurchase,
  type PendingPurchase,
} from "./purchase-request";
import { Button, LinkButton, NetworkBadge, Stepper } from "./ui";
import { WalletChooser, type WalletSession } from "./wallet-chooser";
import "./purchase.css";

export default function PurchaseDrawer({
  itemId,
  priceEtb,
  rate,
  bps,
  locale,
  demo,
  recoveryOnly,
}: PurchaseProps) {
  const { t } = translator(locale);
  const money = new Intl.NumberFormat(locale === "en" ? "en-ET" : "am-ET", {
    maximumFractionDigits: 9,
  });
  const split = priceBreakdown(priceEtb, rate, bps);
  const testSol = (lamports: number) =>
    money.format(lamports / 1_000_000_000) + t(" test SOL", " የሙከራ SOL");
  const [mode, setMode] = useState<"wallet" | "demo" | null>(
    demo ? "demo" : null,
  );
  const [wallet, setWallet] = useState<WalletSession | null>(null);
  const [pending, setPending] = useState<PendingPurchase | null>(() =>
    readPending(itemId),
  );
  const [buyer, setBuyer] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState(-1);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [delivered, setDelivered] = useState<ConfirmedPurchase | null>(null);
  const steps = [
    t("Reserving", "በማስያዝ ላይ"),
    t("Waiting for your wallet", "የቦርሳዎን ማረጋገጫ በመጠበቅ ላይ"),
    t("Sending", "በመላክ ላይ"),
    t("Confirming", "በማረጋገጥ ላይ"),
    t("Passport delivered", "ፓስፖርቱ ደርሷል"),
  ];
  const unavailable = [
    "ALREADY_SOLD",
    "ITEM_NOT_LISTED",
    "NOT_AVAILABLE",
    "ITEM_NOT_FOUND",
    "UNVERIFIED",
    "OWNER_MISMATCH",
    "PAYMENT_MISMATCH",
    "PRICE_CHANGED",
  ].includes(code);
  function save(payment: PendingPurchase | null) {
    setPending(payment);
    rememberPurchase(itemId, payment);
  }
  async function submit() {
    if (submitting.current) return;
    submitting.current = true;
    setBusy(true);
    setCode("");
    let payment = pending;
    try {
      if (!payment) {
        if (recoveryOnly) throw new Error("NOT_AVAILABLE");
        if (!mode || (mode === "wallet" && !wallet))
          throw new Error("WALLET_CHANGED");
        setStep(0);
        const prepared = await purchasePost(
          "prepare",
          mode === "demo"
            ? { itemId, mode }
            : { itemId, mode, buyer: wallet?.address },
          preparedSchema,
        );
        if (
          prepared.mode !== mode ||
          (mode === "wallet" && prepared.buyer !== wallet?.address)
        )
          throw new Error("PAYMENT_MISMATCH");
        if (
          prepared.priceEtb !== priceEtb ||
          prepared.priceLamports !== split.priceLamports ||
          prepared.commissionLamports !== split.commissionLamports
        )
          throw new Error("PRICE_CHANGED");
        setBuyer(prepared.buyer);
        setStep(1);
        const signed =
          mode === "wallet" && wallet
            ? await wallet.sign(prepared.transaction)
            : {
                signature: prepared.signature,
                transaction: prepared.transaction,
              };
        const validated = pendingSchema.safeParse({
          itemId,
          buyer: prepared.buyer,
          ...signed,
        });
        if (!validated.success) throw new Error("SIGNATURE_MISSING");
        payment = validated.data;
        save(payment);
      }
      // A retry always uses the original signature and bytes, even if the first response was lost.
      setStep(payment.transaction ? 2 : 3);
      let result;
      try {
        result = await purchasePost("confirm", payment, confirmedSchema, () =>
          setStep(3),
        );
      } catch (error) {
        if (errorCode(error) !== "CONFIRMATION_PENDING") throw error;
        setStep(3);
        await new Promise((resolve) => window.setTimeout(resolve, 1200));
        result = await purchasePost(
          "confirm",
          { itemId, buyer: payment.buyer, signature: payment.signature },
          confirmedSchema,
        );
      }
      if (
        result.receipt.itemId !== itemId ||
        result.receipt.buyer !== payment.buyer ||
        result.receipt.signature !== payment.signature
      )
        throw new Error("PAYMENT_MISMATCH");
      setDelivered(result.receipt);
      save(null);
      setStep(4);
    } catch (error) {
      const failure = errorCode(error);
      if (payment && !canRetrySamePayment(failure)) save(null);
      setCode(failure);
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }
  if (delivered)
    return (
      <section className="purchase-drawer purchase-done" aria-live="polite">
        <span className="purchase-stamp">{steps[4]}</span>
        <h3>{t("Your digital passport", "የእርስዎ ዲጂታል ፓስፖርት")}</h3>
        <p>
          {t(
            "Solana confirmed the payment and recorded this scarf’s passport in the buyer wallet.",
            "Solana ክፍያውን አረጋግጦ የሻርፑን ፓስፖርት በገዢው ቦርሳ መዝግቧል።",
          )}
        </p>
        <LinkButton href={"/p/" + delivered.assetAddress}>
          {t("Open passport", "ፓስፖርቱን ክፈት")}
        </LinkButton>
        <div className="purchase-links">
          <a href={"/receipt/" + delivered.signature}>
            {t("View receipt", "ደረሰኝ ይመልከቱ")}
          </a>
          <a href={"/me?wallet=" + delivered.buyer}>
            {t("My Passports", "ፓስፖርቶቼ")}
          </a>
          <a href={explorerTx(delivered.signature)}>
            {t("Transaction on Explorer", "ግብይቱን በExplorer ይመልከቱ")}
          </a>
          <a href={explorerAddress(delivered.assetAddress)}>
            {t("Passport on Explorer", "ፓስፖርቱን በExplorer ይመልከቱ")}
          </a>
        </div>
      </section>
    );
  if (recoveryOnly && !pending)
    return (
      <p role="status">{purchaseMessage(code || "NOT_AVAILABLE", locale)}</p>
    );
  return (
    <div className="purchase-drawer">
      <NetworkBadge locale={locale} />
      <div className="purchase-price">
        <strong>{money.format(priceEtb)} {t("ETB", "ብር")}</strong>
        <span>{testSol(split.priceLamports)}</span>
      </div>
      <dl className="purchase-split">
        <div>
          <dt>
            {t("Cooperative receives", "ማኅበሩ የሚቀበለው")}{" "}
            {money.format((10000 - bps) / 100)}%
          </dt>
          <dd>{testSol(split.cooperativeLamports)}</dd>
        </div>
        <div>
          <dt>
            {t("Tibeb commission", "የጥበብ ኮሚሽን")} {money.format(bps / 100)}%
          </dt>
          <dd>{testSol(split.commissionLamports)}</dd>
        </div>
      </dl>
      <p>
        {t(
          "The commission applies only when an item sells here. The same transaction pays the cooperative and moves the passport to the buyer’s wallet.",
          "ኮሚሽኑ የሚከፈለው ዕቃው እዚህ ሲሸጥ ብቻ ነው። ለማኅበሩ ክፍያ መፈጸምና ፓስፖርቱን ወደ ገዢው ቦርሳ ማስተላለፍ በአንድ ግብይት ይከናወናሉ።",
        )}
      </p>
      <fieldset disabled={busy || Boolean(pending) || unavailable}>
        <legend>{t("Buyer wallet", "የገዢ ቦርሳ")}</legend>
        <WalletChooser
          locale={locale}
          onConnect={(address) => {
            setBuyer(address);
            setMode("wallet");
            setCode("");
          }}
          onSession={setWallet}
        />
        <Button
          variant="secondary"
          aria-pressed={mode === "demo"}
          onClick={() => {
            setMode("demo");
            setBuyer("");
            setCode("");
          }}
        >
          {t("Use demo buyer wallet", "የሙከራ ገዢ ቦርሳ ተጠቀም")}
        </Button>
        {mode === "wallet" && wallet && (
          <p role="status">
            {t("Connected", "ተገናኝቷል")} <code>{wallet.address}</code>
          </p>
        )}
        {mode === "demo" && (
          <p role="status">
            {t(
              "The demo buyer uses test SOL and signs for you.",
              "የሙከራ ገዢው የሙከራ SOL ይጠቀማል፣ ለእርስዎም ይፈርማል።",
            )}
          </p>
        )}
      </fieldset>
      {step >= 0 && (
        <div aria-live="polite">
          <Stepper current={step} steps={steps} />
        </div>
      )}
      {code && (
        <div className="purchase-error" role="alert">
          <p>{purchaseMessage(code, locale)}</p>
          {code === "INSUFFICIENT_FUNDS" && (
            <>
              <a
                href="https://faucet.solana.com/"
                target="_blank"
                rel="noreferrer"
              >
                {t("Get Devnet test SOL", "የDevnet ሙከራ SOL ያግኙ")}
              </a>
              {buyer && (
                <p>
                  {t("Buyer address", "የገዢ አድራሻ")} <code>{buyer}</code>
                </p>
              )}
            </>
          )}
        </div>
      )}
      {unavailable ? (
        <LinkButton
          href={code === "PRICE_CHANGED" ? "/shop/" + itemId : "/shop"}
        >
          {code === "PRICE_CHANGED"
            ? t("Review item", "ዕቃውን ይመልከቱ")
            : t("Return to shop", "ወደ ገበያ ተመለስ")}
        </LinkButton>
      ) : (
        <Button
          disabled={busy || (!mode && !pending)}
          onClick={() => void submit()}
        >
          {busy
            ? steps[Math.max(0, step)]
            : pending
              ? t("Check this payment", "ይህን ክፍያ አረጋግጥ")
              : t("Confirm purchase", "ግዢውን አረጋግጥ")}
        </Button>
      )}
      {pending && (
        <a href={explorerTx(pending.signature)}>
          {t("Check transaction on Explorer", "በExplorer ግብይቱን ይመልከቱ")}
        </a>
      )}
    </div>
  );
}
