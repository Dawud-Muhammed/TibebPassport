import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, it } from "vitest";
import { containsKeyMaterial, scanRepository } from "./check-secrets";

const temp: string[] = [];
afterEach(() => {
  for (const directory of temp.splice(0)) rmSync(directory, { recursive: true, force: true });
});

function fixture() {
  const cwd = mkdtempSync(join(tmpdir(), "tibeb-scan-"));
  temp.push(cwd);
  const git = (...args: string[]) =>
    execFileSync("git", args, { cwd, env: { ...process.env, GIT_CONFIG_NOSYSTEM: "1" } });
  git("init", "--quiet");
  git("config", "user.email", "test@example.invalid");
  git("config", "user.name", "Test");
  git("config", "core.hooksPath", "unused-hooks");
  const write = (name: string, content: string) => writeFileSync(join(cwd, name), content);
  return { cwd, git, write };
}

it("recognizes wallet-sized arrays of bytes and secret assignments", () => {
  const bytes = Array.from({ length: 64 }, (_, i) => i);
  expect(containsKeyMaterial(JSON.stringify(bytes, null, 2))).toBe(true);
  expect(containsKeyMaterial(JSON.stringify([...bytes, 1]))).toBe(false);
  expect(containsKeyMaterial(JSON.stringify([...bytes.slice(1), 300]))).toBe(false);
  expect(containsKeyMaterial('{"COOP_SECRET_KEY": "' + "K".repeat(88) + '"}')).toBe(true);
  expect(containsKeyMaterial('{"address": "' + "K".repeat(44) + '"}')).toBe(false);
});

it("checks the index separately from working copies and untracked files", () => {
  const { cwd, git, write } = fixture();
  const data = JSON.stringify(Array<number>(64).fill(1));
  write("notes.txt", data);
  git("add", "notes.txt");
  write("notes.txt", "clean");
  write("new.json", data);
  expect(scanRepository(cwd)).toEqual(["working tree · new.json", "staged · notes.txt"]);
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
  expect(scanRepository(cwd)).toEqual(["committed environment file · .env.local"]);
});
