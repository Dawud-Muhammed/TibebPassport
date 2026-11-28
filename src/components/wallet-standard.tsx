"use client";

import { useState } from "react";
import type {
  Adapter,
  StandardWalletAdapter,
} from "@solana/wallet-adapter-base";
import { useStandardWalletAdapters } from "@solana/wallet-standard-wallet-adapter-react";
import { VersionedTransaction } from "@solana/web3.js";
import bs58 from "bs58";
import { translator } from "@/lib/i18n";
import type { WalletChooserProps, WalletSession } from "./wallet-chooser";
import { Button } from "./ui";

const extraAdapters: Adapter[] = [];
const chain = "solana:devnet";

function isStandard(
  adapter: Adapter,
): adapter is Adapter & StandardWalletAdapter {
  return (
    "standard" in adapter && adapter.standard === true && "wallet" in adapter
  );
}

function signingSession(
  adapter: StandardWalletAdapter,
  address: string,
): WalletSession {
  return {
    address,
    async signMessage(text) {
      const account = adapter.wallet.accounts.find(
        (entry) => entry.address === address,
      );
      const features = adapter.wallet.features;
      if (
        !account ||
        adapter.publicKey?.toBase58() !== address ||
        !("solana:signMessage" in features) ||
        !account.features.includes("solana:signMessage")
      )
        throw new Error("Message signing is unavailable.");
      const [result] = await features["solana:signMessage"].signMessage({
        account,
        message: new TextEncoder().encode(text),
      });
      if (!result) throw new Error("Message signing was cancelled.");
      return bs58.encode(result.signature);
    },
    async sign(encoded) {
      const account = adapter.wallet.accounts.find(
        (entry) => entry.address === address,
      );
      if (adapter.publicKey?.toBase58() !== address || !account)
        throw new Error("WALLET_CHANGED");
      if (
        !account.chains.includes(chain) ||
        !adapter.wallet.chains.includes(chain)
      )
        throw new Error("WRONG_NETWORK");
      const bytes = Uint8Array.from(atob(encoded), (value) =>
        value.charCodeAt(0),
      );
      const prepared = VersionedTransaction.deserialize(bytes);
      if (
        bytes[0] !== 2 ||
        prepared.message.staticAccountKeys[0]?.toBase58() !== address
      )
        throw new Error("PAYMENT_MISMATCH");
      const features = adapter.wallet.features;
      const input = { account, chain, transaction: bytes.slice() } as const;
      if (
        "solana:signTransaction" in features &&
        account.features.includes("solana:signTransaction")
      ) {
        const [result] =
          await features["solana:signTransaction"].signTransaction(input);
        if (!result) throw new Error("SIGNATURE_MISSING");
        // Two compact-array signatures precede the legacy message. Only the buyer's first signature may change.
        const signed = result.signedTransaction;
        if (
          signed.length !== bytes.length ||
          !bytes.every(
            (byte, index) =>
              (index >= 1 && index < 65) || byte === signed[index],
          )
        ) {
          throw new Error("PAYMENT_MISMATCH");
        }
        const signature = signed.slice(1, 65);
        if (!signature.some((byte) => byte !== 0))
          throw new Error("SIGNATURE_MISSING");
        return {
          signature: bs58.encode(signature),
          transaction: btoa(String.fromCharCode(...result.signedTransaction)),
        };
      }
      if (
        "solana:signAndSendTransaction" in features &&
        account.features.includes("solana:signAndSendTransaction")
      ) {
        const [result] = await features[
          "solana:signAndSendTransaction"
        ].signAndSendTransaction({
          ...input,
          options: { preflightCommitment: "confirmed" },
        });
        if (!result || result.signature.length !== 64)
          throw new Error("SIGNATURE_MISSING");
        return { signature: bs58.encode(result.signature) };
      }
      throw new Error("UNSUPPORTED_WALLET");
    },
  };
}

export default function WalletList({
  locale,
  onConnect,
  onSession,
}: WalletChooserProps) {
  const { t } = translator(locale);
  const wallets = useStandardWalletAdapters(extraAdapters).filter(isStandard);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function select(adapter: StandardWalletAdapter) {
    setBusy(true);
    setMessage("");
    try {
      await adapter.connect();
      const address = adapter.publicKey?.toBase58();
      if (!address) throw new Error("disconnected");
      const account = adapter.wallet.accounts.find(
        (entry) => entry.address === address,
      );
      if (
        !account?.chains.includes(chain) ||
        !adapter.wallet.chains.includes(chain)
      ) {
        setMessage(
          t(
            "In your wallet settings, choose Solana Devnet, the practice network. Then connect again.",
            "በቦርሳዎ ቅንብር ውስጥ የሙከራ አውታረ መረቡን Solana Devnet ይምረጡ። ከዚያም እንደገና ያገናኙ።",
          ),
        );
        return;
      }
      onConnect(address);
      onSession?.(signingSession(adapter, address));
    } catch {
      setMessage(
        t(
          "Open your wallet and approve the connection, then try again.",
          "ቦርሳዎን ይክፈቱ፣ ግንኙነቱን ይፍቀዱና ይድገሙ።",
        ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      {wallets.length === 0 && (
        <p>
          {t(
            "We couldn’t find a wallet. On a phone, open this page inside your Solana wallet app. On a computer, turn on your wallet’s browser extension.",
            "ቦርሳ አልተገኘም። በስልክዎ ይህን ገጽ በሶላና ቦርሳ መተግበሪያዎ ውስጥ ይክፈቱ። በኮምፒውተር የቦርሳዎን የአሳሽ ቅጥያ ያብሩ።",
          )}
        </p>
      )}
      {wallets.map((adapter) => (
        <Button
          key={adapter.name}
          variant="secondary"
          disabled={busy}
          onClick={() => void select(adapter)}
        >
          {adapter.name}
        </Button>
      ))}
      {message && <p role="alert">{message}</p>}
    </div>
  );
}
