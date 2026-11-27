import { readServerEnv } from "../env-schema";
import { JsonFileStore } from "./json-file";
import type { RecordStore } from "./model";
import { UpstashRestStore } from "./upstash";

export { JsonFileStore, UpstashRestStore };
export type { RecordStore, Row, Table } from "./model";

export function getStore(
  source: Record<string, string | undefined> = process.env,
): RecordStore {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } =
    readServerEnv(source);
  return url && token ? new UpstashRestStore(url, token) : new JsonFileStore();
}
