import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import {
  containsKeyMaterial,
  scanRepository,
  scanClientBundles,
} from "./check-secrets";

const temp: string[] = [];
afterEach(() => {
  for (const directory of temp.splice(0))
    rmSync(directory, { recursive: true, force: true });
});

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), "tibeb-scan-"));
  temp.push(cwd);
  const git = (...args: string[]) =>
    execFileSync("git", args, {
      cwd,
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" },
    });
  git("init", "--quiet");
  git("config", "user.email", "test@example.invalid");
  git("config", "user.name", "Test");
  git("config", "core.hooksPath", "unused-hooks");
  const write = (name: string, content: string) =>
    writeFileSync(join(cwd, name), content);
  return { cwd, git, write };
}

it("recognizes wallet-sized arrays of bytes and secret assignments", () => {
  const bytes = Array.from({ length: 64 }, (_, i) => i);
  expect(containsKeyMaterial(JSON.stringify(bytes, null, 2))).toBe(true);
  expect(containsKeyMaterial(JSON.stringify([...bytes, 1]))).toBe(false);
  expect(containsKeyMaterial(JSON.stringify([...bytes.slice(1), 300]))).toBe(
    false,
  );
  expect(
    containsKeyMaterial('{"COOP_SECRET_KEY": "' + "K".repeat(88) + '"}'),
  ).toBe(true);
  expect(containsKeyMaterial('{"address": "' + "K".repeat(44) + '"}')).toBe(
    false,
  );
});

it("checks the index separately from working copies and untracked files", () => {
  const { cwd, git, write } = fixture();
  const data = JSON.stringify(Array<number>(64).fill(1));
  write("notes.txt", data);
  git("add", "notes.txt");
  write("notes.txt", "clean");
  write("new.json", data);
  expect(scanRepository(cwd)).toEqual([
    "working tree · new.json",
    "staged · notes.txt",
  ]);
});

it("allows local ignored env, never echoes a value, and flags historical env", () => {
  const { cwd, git, write } = fixture();
  write(".gitignore", ".env*\n!.env.example\n");
  write(".env.example", "COOP_SECRET_KEY=\n");
  write(".env.local", "local");
  git("add", ".gitignore", ".env.example");
  expect(scanRepository(cwd)).toEqual([]);
  git("add", "-f", ".env.local");
  git("commit", "-qm", "fixture");
  git("rm", "-q", ".env.local");
  git("commit", "-qm", "deletion");
  expect(scanRepository(cwd)).toEqual([
    "committed environment file · .env.local",
  ]);
});

it("finds configured secret bytes in deleted non-environment history, including binary blobs", () => {
  const { cwd, git, write } = fixture();
  const secret = randomBytes(32).toString("hex");
  write(".gitignore", ".env.local");
  write(".env.local", "SESSION_SECRET=" + secret);
  writeFileSync(
    join(cwd, "archive.bin"),
    Buffer.concat([Buffer.from([0, 1]), Buffer.from(secret)]),
  );
  git("add", ".gitignore", "archive.bin");
  git("commit", "-qm", "original");
  git("rm", "-q", "archive.bin");
  git("commit", "-qm", "removed");
  const issues = scanRepository(cwd);
  expect(issues).toHaveLength(1);
  expect(issues[0]).toMatch(/^history blob · [a-f0-9]+$/);
  expect(issues.join("")).not.toContain(secret);
});

it("inspects the final client output, accepts dependency constant tables and fails closed if the build is missing", () => {
  const { cwd, write } = fixture();
  expect(scanClientBundles(cwd, true)).toHaveLength(1);
  const secret = randomBytes(32).toString("hex");
  write(".env.local", "UPSTASH_REDIS_REST_TOKEN=" + secret);
  mkdirSync(join(cwd, ".next/static/chunks"), { recursive: true });
  write(
    ".next/static/chunks/vendor.js",
    "const table=" + JSON.stringify(Array<number>(64).fill(13)),
  );
  expect(scanClientBundles(cwd, true)).toEqual([]);
  write(
    ".next/static/chunks/app.js",
    "const setting=" + JSON.stringify(secret),
  );
  const issues = scanClientBundles(cwd, true);
  expect(issues).toHaveLength(1);
  expect(issues[0]).toContain("app.js");
  expect(issues[0]).not.toContain(secret);
});

it("protects a saved treasury key even without an environment assignment", () => {
  const { cwd, write } = fixture();
  const bytes = randomBytes(64);
  mkdirSync(join(cwd, ".keys"));
  write(".gitignore", ".keys/");
  write(".keys/treasury.keypair.json", JSON.stringify(Array.from(bytes)));
  write("notes.txt", bytes.toString("base64"));
  expect(scanRepository(cwd)).toEqual(["working tree · notes.txt"]);
});

it("finds a copied demo administrator password without printing it", () => {
  const { cwd, write } = fixture();
  const password = randomBytes(24).toString("base64url");
  mkdirSync(join(cwd, ".keys"));
  write(".gitignore", ".keys/");
  write(".keys/demo-admin.txt", "Password\n" + password + "\n");
  write("receipt.txt", password);
  const issues = scanRepository(cwd);
  expect(issues).toContain("working tree · receipt.txt");
  expect(issues.join("")).not.toContain(password);
});
