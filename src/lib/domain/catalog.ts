import "server-only";
import { getStore } from "../store";
import type { RecordStore } from "../store";
import { addressSchema } from "./schemas";

export async function passportRecord(
  address: string,
  store: RecordStore = getStore(),
) {
  if (!addressSchema.safeParse(address).success) return null;
  const items = await store.list("items");
  let item = items.find((row) => row.assetAddress === address);
  if (item) {
    if (
      item.id.startsWith("unit-") &&
      (await (
        await import("../marketplace/products")
      ).makerConsentWithdrawn(item.id))
    )
      return null;
    const document = await store.get("stories", item.id);
    if (document && new URL(document.external_url).pathname === "/p/" + address)
      return { item, document };
    return null;
  }
  // A registration interrupted before confirmation still has a signed story.
  // Its public page runs the same live checks as every other passport.
  const document = (await store.list("stories")).find(
    (row) => new URL(row.external_url).pathname === "/p/" + address,
  );
  if (!document) return null;
  item = items.find(
    (row) => row.id === document.tibeb.craft.id && !row.assetAddress,
  );
  if (
    item?.id.startsWith("unit-") &&
    (await (
      await import("../marketplace/products")
    ).makerConsentWithdrawn(item.id))
  )
    return null;
  return item ? { item, document } : null;
}
