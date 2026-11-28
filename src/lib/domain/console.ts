import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { sampleItem } from "../../../seed/demo";
import { getServerEnv } from "../env";
import { coopSessionCookie, hasCoopAccess } from "../security/session";
import { walletAddress } from "../solana/keys";
import { readPassportOnChain } from "../solana/passport";
import { getStore } from "../store";
import { idSchema } from "./schemas";
import type { Cooperative, CraftItem } from "./types";

export const consoleAccess = cache(async () => {
  const env = getServerEnv();
  const open = !env.COOP_ACCESS_CODE;
  return {
    open,
    allowed:
      open ||
      (await hasCoopAccess((await cookies()).get(coopSessionCookie)?.value)),
  };
});

export async function requireConsolePage() {
  const access = await consoleAccess();
  if (!access.allowed) redirect("/coop");
  return access;
}

export const consoleCooperative = cache(async () => {
  await requireConsolePage();
  const coop = await getStore().get("cooperatives", sampleItem.cooperativeId);
  if (coop?.status !== "verified") return null;
  if (getServerEnv().COOP_SECRET_KEY && coop.wallet !== walletAddress("coop"))
    return null;
  return coop;
});

export async function getConsoleItem(id: string) {
  const cooperative = await consoleCooperative();
  if (!cooperative || !idSchema.safeParse(id).success) return null;
  const store = getStore();
  const item = await store.get("items", id);
  if (item?.cooperativeId !== cooperative.id) return null;
  const [maker, document] = await Promise.all([
    store.get("makers", item.makerId),
    store.get("stories", item.id),
  ]);
  return { item, cooperative, maker, document };
}

export type ConsoleStatus =
  "draft" | "recorded" | "listed" | "sold" | "transferred" | "unknown";
export async function consoleStatus(
  item: CraftItem,
  coop: Cooperative,
): Promise<ConsoleStatus> {
  if (!item.assetAddress) return "draft";
  try {
    const chain = await readPassportOnChain(item.assetAddress);
    if (
      !chain ||
      !chain.collectionAddress ||
      chain.collectionAddress !== item.collectionAddress ||
      chain.updateAuthority !== coop.wallet
    )
      return "unknown";
    if (chain.owner === coop.wallet) return item.listed ? "listed" : "recorded";
    const receipts = await getStore().list("receipts");
    return receipts.some(
      (sale) =>
        sale.assetAddress === item.assetAddress && sale.buyer === chain.owner,
    )
      ? "sold"
      : "transferred";
  } catch {
    return "unknown";
  }
}
