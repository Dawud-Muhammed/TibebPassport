import "server-only";
import { fetchAssetsByOwner } from "@metaplex-foundation/mpl-core";
import { sampleItemId } from "../../../seed/demo";
import { getStore } from "@/lib/store";
import { getUmi } from "./umi";
import { verifyPassport } from "./verify";

export async function ownedPassports(wallet: string) {
  const store = getStore();
  const items = await store.list("items");
  let indexed = true;
  let candidates: Set<string>;
  try {
    const umi = await getUmi();
    const assets = await fetchAssetsByOwner(umi, wallet, {
      skipDerivePlugins: true,
    });
    candidates = new Set(assets.map((asset) => asset.publicKey.toString()));
  } catch {
    indexed = false;
    candidates = new Set(
      (await store.list("receipts"))
        .filter((receipt) => receipt.buyer === wallet)
        .map((receipt) => receipt.assetAddress),
    );
  }
  const passports = [];
  for (const item of items) {
    const address = item.assetAddress;
    if (!address) continue;
    const candidate = candidates.has(address);
    // A read-only deployed store may have no receipt. Check the known sample's
    // asset account directly without querying every registered item per wallet.
    if (!candidate && (indexed || item.id !== sampleItemId)) continue;
    const report = await verifyPassport(address);
    if (report.owner && report.owner !== wallet) continue;
    if (
      !report.owner &&
      !indexed &&
      (!candidate || report.verdict !== "unavailable")
    )
      continue;
    const ownershipSource = indexed
      ? "owner-index"
      : report.owner === wallet
        ? "asset"
        : "receipt";
    const hidden =
      item.id.startsWith("unit-") &&
      (await import("@/lib/marketplace/products")
        .then(({ makerConsentWithdrawn }) => makerConsentWithdrawn(item.id))
        .catch(() => true));
    passports.push({
      item: hidden ? null : item,
      address,
      verdict: report.verdict,
      ownershipSource,
      ownerConfirmed: ownershipSource !== "receipt",
    });
  }
  const hasDirect = passports.some((row) => row.ownershipSource === "asset");
  const hasReceipts = passports.some(
    (row) => row.ownershipSource === "receipt",
  );
  const source = indexed
    ? "chain"
    : hasDirect
      ? hasReceipts
        ? "mixed"
        : "direct"
      : "receipts";
  return { wallet, source, passports };
}
