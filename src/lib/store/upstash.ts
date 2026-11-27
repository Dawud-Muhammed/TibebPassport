import { z } from "zod";
import { mintWindows, parseRow, recordId } from "./model";
import type { LimitOptions, RecordStore, Row, Table } from "./model";

const consumeScript = `
if #KEYS == 3 and redis.call("EXISTS", KEYS[3]) == 1 then return 1 end
for i = 1, 2 do
  if tonumber(redis.call("GET", KEYS[i]) or "0") >= tonumber(ARGV[i]) then return 0 end
end
for i = 1, 2 do
  redis.call("INCR", KEYS[i])
  redis.call("PEXPIRE", KEYS[i], ARGV[i + 2])
end
if #KEYS == 3 then redis.call("SET", KEYS[3], "1", "PX", ARGV[4]) end
return 1`;

export class UpstashRestStore implements RecordStore {
  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly namespace = "tibeb:v1",
  ) {}
  private key(value: string) {
    return `{${this.namespace}}:${value}`;
  }

  private async command(args: (string | number)[]) {
    // A failed response may have been committed. Callers can reconcile by key.
    const response = await fetch(this.url, {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
      redirect: "error",
    });
    if (!response.ok)
      throw new Error(`Record store unavailable (HTTP ${response.status}).`);
    const envelope = z
      .object({ result: z.unknown(), error: z.string().optional() })
      .parse(await response.json());
    if (envelope.error || !("result" in envelope))
      throw new Error("Record store could not complete the operation.");
    return envelope.result;
  }

  async get<K extends Table>(table: K, id: string) {
    const raw = z
      .string()
      .nullable()
      .parse(await this.command(["HGET", this.key(table), recordId(id)]));
    return raw === null ? null : parseRow(table, JSON.parse(raw) as unknown);
  }
  async list<K extends Table>(table: K) {
    const values = z
      .array(z.string())
      .parse(await this.command(["HVALS", this.key(table)]));
    return values.map((raw) => parseRow(table, JSON.parse(raw) as unknown));
  }
  async put<K extends Table>(table: K, id: string, row: Row<K>) {
    await this.command([
      "HSET",
      this.key(table),
      recordId(id),
      JSON.stringify(parseRow(table, row)),
    ]);
  }
  async create<K extends Table>(table: K, id: string, row: Row<K>) {
    return (
      (await this.command([
        "HSETNX",
        this.key(table),
        recordId(id),
        JSON.stringify(parseRow(table, row)),
      ])) === 1
    );
  }
  async consumeMint(
    ip: string,
    hourlyLimit: number,
    dailyLimit: number,
    nowMs = Date.now(),
    options: LimitOptions = {},
  ) {
    const [hour, day] = mintWindows(ip, hourlyLimit, dailyLimit, nowMs);
    const scope = options.scope ?? "mint";
    const keys: string[] = [hour.key, day.key];
    if (options.reservation)
      keys.push(`reservation:${recordId(options.reservation)}`);
    const result = await this.command([
      "EVAL",
      consumeScript,
      keys.length,
      ...keys.map((key) => this.key(`${scope}:${key}`)),
      hour.limit,
      day.limit,
      hour.end - nowMs,
      day.end - nowMs,
    ]);
    return z.union([z.literal(0), z.literal(1)]).parse(result) === 1;
  }
}
