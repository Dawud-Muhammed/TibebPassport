import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseDemoCredential } from "../src/lib/identity/demo-password";
import { accountSchema, stateSchema } from "../src/lib/identity/model";
import { changeIdentity } from "../src/lib/identity/data";

const port = "3017";
const origin = "http://127.0.0.1:" + port;
const rehearsalRoot = resolve(".data", "fresh-demos");
const importedAccount = resolve(".keys", "fresh-demo-admin.json");

function localAdmin(directory: string) {
  const database = join(directory, "private.sqlite");
  if (!existsSync(database)) return undefined;
  const db = new DatabaseSync(database, { readOnly: true });
  try {
    const table = db
      .prepare(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='private_state'",
      )
      .get();
    if (!table) return undefined;
    const row = db
      .prepare("SELECT value FROM private_state WHERE namespace=?")
      .get("tibeb:private:v1:identity");
    if (!row) return undefined;
    const state = stateSchema.parse(JSON.parse(String(row.value)));
    const candidates = Object.values(state.users).filter(
      (user) => user.demoAdmin,
    );
    if (
      candidates.length > 1 ||
      (candidates[0] && candidates[0].role !== "admin")
    )
      throw new Error(
        "The source does not have one active demo administrator.",
      );
    return candidates[0];
  } finally {
    db.close();
  }
}

async function findAdmin(source: string) {
  const account = localAdmin(source);
  if (account) return account;
  if (existsSync(importedAccount)) {
    const user = accountSchema.parse(
      JSON.parse(await readFile(importedAccount, "utf8")),
    );
    if (!user.demoAdmin || user.role !== "admin")
      throw new Error("The saved account is not a demo administrator.");
    return user;
  }
  // Carry forward the ID created by first sign-in in an earlier rehearsal.
  const directories = await readdir(rehearsalRoot, { withFileTypes: true });
  const names = directories
    .filter((d) => d.isDirectory() && /^run-\d+-/.test(d.name))
    .map((d) => d.name)
    .sort()
    .reverse();
  for (const name of names) {
    const previous = localAdmin(join(rehearsalRoot, name));
    if (previous) return previous;
  }
}

async function run() {
  if (!parseDemoCredential(process.env.TIBEB_DEMO_ADMIN_CREDENTIAL))
    throw new Error("Set up your demo login first with pnpm admin:setup.");
  const source = resolve(process.env.TIBEB_DATA_DIR || ".data");
  await mkdir(rehearsalRoot, { recursive: true, mode: 0o700 });
  const admin = await findAdmin(source);
  const directory = await mkdtemp(
    join(rehearsalRoot, "run-" + Date.now() + "-"),
  );

  // Explicit empty values also prevent Next.js from restoring Redis from .env.local.
  Object.assign(process.env, {
    VERCEL: "",
    UPSTASH_REDIS_REST_URL: "",
    UPSTASH_REDIS_REST_TOKEN: "",
    SOLANA_CLUSTER: "devnet",
    NEXT_PUBLIC_APP_URL: origin,
    TIBEB_DATA_DIR: directory,
  });
  if (admin)
    await changeIdentity((state) => {
      state.users[admin.id] = admin;
    });
  console.log(
    admin
      ? "Kept the existing demo administrator."
      : "Your first sign-in creates the demo administrator.",
    "\nFresh local records: .data/fresh-demos/" + basename(directory),
    "\nOpen " + origin + "/admin/login in a private browser window.",
  );
  const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
  const child = spawn(
    process.execPath,
    [next, "dev", "--webpack", "--hostname", "127.0.0.1", "--port", port],
    {
      stdio: "inherit",
    },
  );
  process.once("SIGINT", () => child.kill("SIGINT"));
  process.once("SIGTERM", () => child.kill("SIGTERM"));
  child.once("error", () => {
    process.exitCode = 1;
  });
  child.once("exit", (code) => {
    process.exitCode = code ?? 0;
  });
}

run().catch((error: unknown) => {
  console.error(
    error instanceof Error
      ? error.message
      : "The fresh local demo could not start.",
  );
  process.exitCode = 1;
});
