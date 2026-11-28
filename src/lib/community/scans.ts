import "server-only";
import { z } from "zod";
import { getStore } from "@/lib/store";
import {
  readPrivateState,
  updatePrivateState,
} from "@/lib/store/private-state";
import { addressSchema } from "@/lib/domain/schemas";
const schema = z.record(addressSchema, z.int().nonnegative());
const initial = (): z.infer<typeof schema> => ({});
export function scanTotals() {
  return readPrivateState("tag-opens", schema, initial);
}
export async function countTag(address: string) {
  const known = (await getStore().list("items")).some(
    (i) => i.assetAddress === address && i.id.startsWith("unit-"),
  );
  if (known)
    await updatePrivateState("tag-opens", schema, initial, (s) => {
      s[address] = (s[address] ?? 0) + 1;
    });
}
