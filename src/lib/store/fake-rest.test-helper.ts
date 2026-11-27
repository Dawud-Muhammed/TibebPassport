import { createServer } from "node:http";
import { once } from "node:events";
import { z } from "zod";

// Implements the small Redis command surface the contract exercises, over HTTP.
export async function fakeRest() {
  const hashes = new Map<string, Map<string, string>>();
  const counters = new Map<string, number>();
  const token = "local-contract-test";
  function run([command, key = "", field = "", value = "", ...rest]: string[]) {
    const hash = hashes.get(key) ?? new Map<string, string>();
    switch (command) {
      case "HGET":
        return hash.get(field) ?? null;
      case "HVALS":
        return Array.from(hash.values());
      case "HSET":
      case "HSETNX": {
        const exists = hash.has(field);
        if (command === "HSET" || !exists) hash.set(field, value);
        hashes.set(key, hash);
        return exists ? 0 : 1;
      }
      case "EVAL": {
        const [day = ""] = rest;
        const reserved = Number(field) === 3 ? rest[1] : undefined;
        const [perIp, global] = rest.slice(Number(field) - 1);
        if (reserved && counters.has(reserved)) return 1;
        if (
          (counters.get(value) ?? 0) >= Number(perIp) ||
          (counters.get(day) ?? 0) >= Number(global)
        )
          return 0;
        if (reserved) counters.set(reserved, 1);
        counters.set(value, (counters.get(value) ?? 0) + 1);
        counters.set(day, (counters.get(day) ?? 0) + 1);
        return 1;
      }
      default:
        throw new Error("Unsupported Redis command");
    }
  }
  const server = createServer((req, res) => {
    if (
      req.method !== "POST" ||
      req.headers.authorization !== `Bearer ${token}`
    ) {
      res.writeHead(403).end();
      return;
    }
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const data = JSON.parse(
          Buffer.concat(chunks).toString("utf8"),
        ) as unknown;
        const args = z
          .array(z.union([z.string(), z.number()]))
          .parse(data)
          .map(String);
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify({ result: run(args) }));
      } catch {
        res.writeHead(400).end();
      }
    });
  });
  const listening = once(server, "listening");
  server.listen(0, "127.0.0.1");
  await listening;
  const address = server.address();
  if (!address || typeof address === "string")
    throw new Error("Expected local TCP address.");
  return {
    url: `http://127.0.0.1:${address.port}`,
    token,
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
        server.closeAllConnections();
      }),
  };
}
