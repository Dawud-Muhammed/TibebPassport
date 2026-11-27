import "server-only";
import { fetchAssetsByOwner } from "@metaplex-foundation/mpl-core";
import { getStore } from "@/lib/store";
import { getUmi } from "./umi";
import { verifyPassport } from "./verify";

export async function ownedPassports(wallet: string) {
  const store = getStore();
  const items = await store.list("items");
  let source: "chain" | "receipts" = "chain";
  let candidates: Set<string>;
  try {
    const umi = await getUmi();
    const assets = await fetchAssetsByOwner(umi, wallet, {
      skipDerivePlugins: true,
    });
    candidates = new Set(assets.map((asset) => asset.publicKey.toString()));
  } catch {
    source = "receipts";
    candidates = new Set(
      (await store.list("receipts"))
        .filter((receipt) => receipt.buyer === wallet)
        .map((receipt) => receipt.assetAddress),
    );
  }
  const passports = [];
  for (const item of items) {
    if (!item.assetAddress || !candidates.has(item.assetAddress)) continue;
    const report = await verifyPassport(item.assetAddress);
    if (report.owner && report.owner !== wallet) continue;
    if (
      source === "receipts" &&
      report.verdict !== "unavailable" &&
      !report.owner
    )
      continue;
    passports.push({
      item,
      address: item.assetAddress,
      verdict: report.verdict,
      ownerConfirmed: report.owner === wallet || source === "chain",
    });
  }
  return { wallet, source, passports };
}
