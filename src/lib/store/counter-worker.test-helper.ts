import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { JsonFileStore } from "./json-file";

const [directory, mode, workerId] = process.argv.slice(2);
if (!directory) throw new Error("A temporary test directory is required.");

if (mode === "hold") {
  const handle = new DatabaseSync(
    join(directory, "mint-counters.json.lock.sqlite"),
  );
  handle.exec("BEGIN IMMEDIATE");
  process.on("message", () => handle.close());
  process.send?.("locked");
} else {
  const store = new JsonFileStore(directory);
  const hourly = mode === "mint";
  const scope = hourly ? "mint" : "login";
  const ip = hourly ? "shared" : "client-" + workerId;
  process.once("message", async () => {
    const claim = (reservation: string) =>
      store.consumeMint(ip, hourly ? 2 : 10, hourly ? 3 : 2, 1000, {
        scope,
        reservation,
      });
    const replay = hourly && (await claim("legacy-reservation"));
    const grants = await Promise.all(
      [0, 1, 2].map((n) => claim("worker-" + workerId + "-" + n)),
    );
    process.send?.({ replay, approved: grants.filter(Boolean).length });
    process.disconnect?.();
  });
  process.send?.("ready");
}
