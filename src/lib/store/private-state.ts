import "server-only";
import { mkdir, open } from "node:fs/promises";
import { resolve, join } from "node:path";
import { z } from "zod";

function config() {
  const { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: token } =
    process.env;
  if (url && token)
    return { url: z.url({ protocol: /^https$/ }).parse(url), token };
  if (url || token || process.env.VERCEL === "1")
    throw new Error("Private storage is unavailable.");
  return null;
}

async function redis(url: string, token: string, command: (string | number)[]) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      authorization: "Bearer " + token,
      "content-type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("Private storage is unavailable.");
  const result = z
    .object({ result: z.union([z.string(), z.number(), z.null()]) })
    .parse(await response.json());
  return result.result;
}

async function openLocal() {
  const directory = resolve(process.env.TIBEB_DATA_DIR || ".data");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const { DatabaseSync } = await import("node:sqlite");
  const path = join(directory, "private.sqlite");
  const file = await open(path, "a", 0o600);
  try {
    await file.chmod(0o600);
  } finally {
    await file.close();
  }
  const db = new DatabaseSync(path);
  try {
    db.exec(
      "PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS private_state (namespace TEXT PRIMARY KEY, value TEXT NOT NULL)",
    );
    return db;
  } catch (error) {
    db.close();
    throw error;
  }
}

function stateKey(name: string) {
  return (
    "tibeb:private:v1:" +
    z
      .string()
      .regex(/^[a-z][a-z0-9-]{0,95}$/)
      .parse(name)
  );
}

export async function readPrivateState<S>(
  name: string,
  schema: z.ZodType<S>,
  initial: () => S,
): Promise<S> {
  const key = stateKey(name),
    remote = config();
  let raw: unknown;
  if (remote) raw = await redis(remote.url, remote.token, ["GET", key]);
  else {
    const db = await openLocal();
    try {
      raw = db
        .prepare("SELECT value FROM private_state WHERE namespace=?")
        .get(key)?.value;
    } finally {
      db.close();
    }
  }
  return raw == null
    ? initial()
    : schema.parse(JSON.parse(z.string().parse(raw)));
}

// update() runs synchronously, may be retried, and must have no external side effects.
export async function updatePrivateState<S, T>(
  name: string,
  schema: z.ZodType<S>,
  initial: () => S,
  update: (state: S) => T,
): Promise<T> {
  const key = stateKey(name),
    remote = config();
  const apply = (raw: unknown) => {
    const state =
      raw == null ? initial() : schema.parse(JSON.parse(z.string().parse(raw)));
    const result = update(state);
    return { result, value: JSON.stringify(schema.parse(state)) };
  };
  if (remote) {
    const script =
      "local old=redis.call('GET',KEYS[1]); if (old or '')~=ARGV[1] then return 0 end; redis.call('SET',KEYS[1],ARGV[2]); return 1";
    for (let attempt = 0; attempt < 12; attempt++) {
      const raw = z
        .string()
        .nullable()
        .parse(await redis(remote.url, remote.token, ["GET", key]));
      const { result, value } = apply(raw);
      if (
        (await redis(remote.url, remote.token, [
          "EVAL",
          script,
          1,
          key,
          raw ?? "",
          value,
        ])) === 1
      )
        return result;
    }
    throw new Error("Private storage is busy. Try again.");
  }
  const db = await openLocal();
  try {
    db.exec("BEGIN IMMEDIATE");
    const raw = db
      .prepare("SELECT value FROM private_state WHERE namespace=?")
      .get(key)?.value;
    const { result, value } = apply(raw);
    db.prepare(
      "INSERT INTO private_state VALUES (?,?) ON CONFLICT(namespace) DO UPDATE SET value=excluded.value",
    ).run(key, value);
    db.exec("COMMIT");
    return result;
  } finally {
    db.close();
  }
}
