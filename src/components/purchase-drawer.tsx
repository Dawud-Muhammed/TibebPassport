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
    t("Checking availability", "ሻርፑ ለሽያጭ መኖሩን በማጣራት ላይ"),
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
        const failure = errorCode(error);
        if (failure !== "CONFIRMATION_PENDING" && failure !== "RPC_UNAVAILABLE")
          throw error;
        setStep(3);
        await new Promise((resolve) => window.setTimeout(resolve, 1200));
        result = await purchasePost(
          "confirm",
          failure === "RPC_UNAVAILABLE"
            ? payment
            : { itemId, buyer: payment.buyer, signature: payment.signature },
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
            "Your practice payment went through. Open the scarf’s passport or keep the receipt.",
            "የሙከራ ክፍያዎ ተፈጽሟል። የሻርፑን ፓስፖርት ይክፈቱ ወይም ደረሰኙን ያስቀምጡ።",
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
            {t("View public payment record", "ይፋዊውን የክፍያ መዝገብ ይመልከቱ")}
          </a>
          <a href={explorerAddress(delivered.assetAddress)}>
            {t("View public passport record", "ይፋዊውን የፓስፖርት መዝገብ ይመልከቱ")}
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
        <strong>{testSol(split.priceLamports)}</strong>
        <span>
          {t("Scarf price", "የሻርፑ ዋጋ")} · {money.format(priceEtb)}{" "}
          {t("birr", "ብር")}
        </span>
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
            {t("Tibeb receives", "ጥበብ የሚቀበለው")} {money.format(bps / 100)}%
          </dt>
          <dd>{testSol(split.commissionLamports)}</dd>
        </div>
      </dl>
      <p>
        {t(
          "This practice purchase delivers a digital passport. No real money or scarf delivery is involved.",
          "በዚህ የሙከራ ግዢ ዲጂታል ፓስፖርት ይቀበላሉ። እውነተኛ ገንዘብ አይከፍሉም፤ ሻርፕም አይላክም።",
        )}
      </p>
      <fieldset disabled={busy || Boolean(pending) || unavailable}>
        <legend>{t("Where should the passport go?", "ፓስፖርቱ ወዴት ይላክ?")}</legend>
        <p>
          {t(
            "A wallet holds your test money and passports. You can try the shared wallet without signing up.",
            "ቦርሳዎ የሙከራ ገንዘብዎንና ፓስፖርቶችዎን ይይዛል። ሳይመዘገቡ የጋራውን ቦርሳ መሞከር ይችላሉ።",
          )}
        </p>
        <Button
          variant="secondary"
          aria-pressed={mode === "demo"}
          onClick={() => {
            setMode("demo");
            setBuyer("");
            setCode("");
          }}
        >
          {t("Use the shared practice wallet", "የጋራውን የሙከራ ቦርሳ ይጠቀሙ")}
        </Button>
        <WalletChooser
          locale={locale}
          onConnect={(address) => {
            setBuyer(address);
            setMode("wallet");
            setCode("");
          }}
          onSession={setWallet}
        />
        {mode === "wallet" && wallet && (
          <p role="status">
            {t("Connected", "ተገናኝቷል")} <code>{wallet.address}</code>
          </p>
        )}
        {mode === "demo" && (
          <p role="status">
            {t(
              "Your passport will go into the shared wallet. Anyone trying Tibeb can view it there.",
              "ፓስፖርቱ ወደ የጋራው ቦርሳ ይገባል። ጥበብን የሚሞክር ሁሉ እዚያ ሊያየው ይችላል።",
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
          <p>
            {code === "INSUFFICIENT_FUNDS" && mode === "demo"
              ? t(
                  "The shared wallet has run out of test money. Try again later or use your own wallet.",
                  "የጋራው ቦርሳ በቂ የሙከራ ገንዘብ የለውም። ቆይተው ይሞክሩ ወይም የራስዎን ቦርሳ ይጠቀሙ።",
                )
              : purchaseMessage(code, locale)}
          </p>
          {code === "INSUFFICIENT_FUNDS" && mode === "wallet" && (
            <>
              <a
                href={
                  "https://faucet.solana.com/?cluster=devnet&walletAddress=" +
                  encodeURIComponent(buyer)
                }
                target="_blank"
                rel="noreferrer"
              >
                {t("Get free test money", "ነፃ የሙከራ ገንዘብ ያግኙ")}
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
          {t("View public payment record", "ይፋዊውን የክፍያ መዝገብ ይመልከቱ")}
        </a>
      )}
    </div>
  );
}
