import { z } from "zod";
export function privateRecordKey(prefix: "proof" | "thread", id: string) {
  return prefix + "-" + z.uuid().parse(id);
}
