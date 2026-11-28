import { readServerEnv } from "../env-schema";
import { SnapshotStore } from "./snapshot";
import { JsonFileStore } from "./json-file";
import type { RecordStore } from "./model";
import { UpstashRestStore } from "./upstash";

export { JsonFileStore, UpstashRestStore };
export type { RecordStore, Row, Table } from "./model";

function storeConfig(source: Record<string, string | undefined>) {
  const {
    UPSTASH_REDIS_REST_URL: url,
    UPSTASH_REDIS_REST_TOKEN: token,
    NEXT_PUBLIC_APP_URL: origin,
  } = readServerEnv(source);
  if (url && token) return { driver: "upstash", url, token } as const;
  if (source.VERCEL === "1") return { driver: "snapshot", origin } as const;
  return { driver: "json", directory: source.TIBEB_DATA_DIR } as const;
}

export function getStoreDriver(
  source: Record<string, string | undefined> = process.env,
) {
  return storeConfig(source).driver;
}

export function getStore(
  source: Record<string, string | undefined> = process.env,
): RecordStore {
  const config = storeConfig(source);
  if (config.driver === "upstash")
    return new UpstashRestStore(config.url, config.token);
  if (config.driver === "snapshot") return new SnapshotStore(config.origin);
  return new JsonFileStore(config.directory);
}
