import { fork } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import { JsonFileStore } from "./json-file";
import { mintWindows } from "./model";

const worker = fileURLToPath(
  new URL("./counter-worker.test-helper.ts", import.meta.url),
);
const start = (dir: string, mode: string, id = 0) =>
  fork(worker, [dir, mode, String(id)], {
    execArgv: ["--import", "tsx"],
    stdio: ["ignore", "ignore", "inherit", "ipc"],
  });

it.each(["mint", "login"] as const)(
  "shares %s limits across independent processes",
  async (scope) => {
    const dir = await mkdtemp(join(tmpdir(), "tibeb-counter-process-"));
    const workers = [];
    try {
      if (scope === "mint") {
        const [hour, day] = mintWindows("shared", 2, 3, 1000);
        await writeFile(
          join(dir, "mint-counters.json"),
          JSON.stringify({
            [hour.key]: { count: 1, end: hour.end },
            [day.key]: { count: 1, end: day.end },
            "reservation:legacy-reservation": { count: 1, end: day.end },
          }),
        );
      }
      for (let i = 0; i < 3; i++) workers.push(start(dir, scope, i));
      await Promise.all(workers.map((child) => once(child, "message")));
      const replies = workers.map(async (child) => {
        const result = once(child, "message");
        child.send("claim");
        const [reply] = await result;
        return reply as { replay: boolean; approved: number };
      });
      const results = await Promise.all(replies);
      expect(results.reduce((count, r) => count + r.approved, 0)).toBe(
        scope === "mint" ? 1 : 2,
      );
      if (scope === "mint") {
        expect(results.every((r) => r.replay)).toBe(true);
        const store = new JsonFileStore(dir);
        expect(await store.consumeMint("different", 2, 3, 1000)).toBe(true);
        expect(await store.consumeMint("another", 2, 3, 1000)).toBe(false);
      }
    } finally {
      for (const child of workers) child.kill();
      await rm(dir, { recursive: true, force: true });
    }
  },
  20000,
);

it("recovers immediately after the process holding a counter lock is killed", async () => {
  const dir = await mkdtemp(join(tmpdir(), "tibeb-counter-recovery-"));
  const holder = start(dir, "hold");
  try {
    expect((await once(holder, "message"))[0]).toBe("locked");
    const claim = new JsonFileStore(dir).consumeMint("client", 1, 1, 1000);
    expect(await Promise.race([claim, delay(75, "waiting")])).toBe("waiting");
    const exited = once(holder, "exit");
    holder.kill("SIGKILL");
    await exited;
    expect(await claim).toBe(true);
    expect(await new JsonFileStore(dir).consumeMint("client", 1, 1, 1000)).toBe(
      false,
    );
  } finally {
    holder.kill();
    await rm(dir, { recursive: true, force: true });
  }
}, 15000);
