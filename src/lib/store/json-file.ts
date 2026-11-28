import { createHash, randomUUID } from "node:crypto";
import {
  mkdir,
  readFile,
  readdir,
  rename,
  rm,
  writeFile,
  link,
} from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";
import { mintWindows, parseRow, recordId } from "./model";
import type { LimitOptions, RecordStore, Row, Table } from "./model";

function codeIs(error: unknown, code: string) {
  return error instanceof Error && "code" in error && error.code === code;
}

async function readJson(path: string): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path, "utf8")) as unknown;
  } catch (error) {
    if (codeIs(error, "ENOENT")) return null;
    throw error;
  }
}

// All writers publish complete files. link() provides atomic create-if-absent
// even when the CLI and the web process register the same record concurrently.
async function publish(path: string, value: unknown, createOnly = false) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporary, JSON.stringify(value), {
      flag: "wx",
      mode: 0o600,
    });
    if (createOnly) {
      try {
        await link(temporary, path);
      } catch (error) {
        if (codeIs(error, "EEXIST")) return false;
        throw error;
      }
    } else {
      await rename(temporary, path);
    }
    return true;
  } finally {
    await rm(temporary, { force: true });
  }
}

const counterSchema = z.record(
  z.string(),
  z.object({ count: z.int().nonnegative(), end: z.int().positive() }),
);
const pending = new Map<string, Promise<unknown>>();

function withLock<T>(path: string, operation: () => Promise<T>): Promise<T> {
  const previous = pending.get(path) ?? Promise.resolve();
  const next = previous.catch(() => undefined).then(operation);
  pending.set(path, next);
  return next.finally(() => {
    if (pending.get(path) === next) pending.delete(path);
  });
}

// Keep the existing JSON counters. SQLite owns only the per-scope OS lock:
// a dead process releases it without another writer having to unlink a file.
async function withCounterLock<T>(path: string, operation: () => Promise<T>) {
  await mkdir(dirname(path), { recursive: true });
  const { DatabaseSync } = await import("node:sqlite");
  const lock = new DatabaseSync(path + ".lock.sqlite");
  try {
    const deadline = performance.now() + 5000;
    for (;;) {
      try {
        lock.exec("BEGIN IMMEDIATE");
        break;
      } catch (error) {
        // SQLITE_BUSY (5). Yield while the other writer publishes its JSON.
        if (
          !(
            error instanceof Error &&
            "errcode" in error &&
            error.errcode === 5
          ) ||
          performance.now() >= deadline
        )
          throw error;
        await delay(15);
      }
    }
    return await operation();
  } finally {
    lock.close();
  }
}

export class JsonFileStore implements RecordStore {
  private readonly directory: string;
  constructor(directory = ".data") {
    this.directory = resolve(directory);
  }

  private path(table: Table, id: string) {
    return join(
      this.directory,
      table,
      `r-${createHash("sha256").update(recordId(id)).digest("hex")}.json`,
    );
  }

  async get<K extends Table>(table: K, id: string) {
    const value = await readJson(this.path(table, id));
    return value === null ? null : parseRow(table, value);
  }

  async list<K extends Table>(table: K): Promise<Row<K>[]> {
    const directory = join(this.directory, table);
    let names: string[];
    try {
      names = await readdir(directory);
    } catch (error) {
      if (codeIs(error, "ENOENT")) return [];
      throw error;
    }
    return Promise.all(
      names
        .filter((name) => name.startsWith("r-") && name.endsWith(".json"))
        .map(async (name) => {
          return parseRow(table, await readJson(join(directory, name)));
        }),
    );
  }

  async put<K extends Table>(table: K, id: string, row: Row<K>) {
    const path = this.path(table, id);
    const value = parseRow(table, row);
    await withLock(path, () => publish(path, value));
  }

  async create<K extends Table>(table: K, id: string, row: Row<K>) {
    const path = this.path(table, id);
    const value = parseRow(table, row);
    return withLock(path, () => publish(path, value, true));
  }

  async consumeMint(
    ip: string,
    hourlyLimit: number,
    dailyLimit: number,
    nowMs = Date.now(),
    options: LimitOptions = {},
  ) {
    const windows = mintWindows(ip, hourlyLimit, dailyLimit, nowMs);
    const path = join(
      this.directory,
      `${options.scope ?? "mint"}-counters.json`,
    );
    const marker = options.reservation
      ? `reservation:${recordId(options.reservation)}`
      : undefined;
    return withCounterLock(path, async () => {
      const counters = counterSchema.parse((await readJson(path)) ?? {});
      if (marker && (counters[marker]?.end ?? 0) > nowMs) return true;
      if (
        windows.some(({ key, limit }) => (counters[key]?.count ?? 0) >= limit)
      )
        return false;
      for (const [key, counter] of Object.entries(counters)) {
        if (counter.end <= nowMs) delete counters[key];
      }
      for (const { key, end } of windows)
        counters[key] = { count: (counters[key]?.count ?? 0) + 1, end };
      if (marker) counters[marker] = { count: 1, end: windows[1].end };
      await publish(path, counters);
      return true;
    });
  }
}
