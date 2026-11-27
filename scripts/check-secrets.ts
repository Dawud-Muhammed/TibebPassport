import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { basename, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const byte = "(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])";
const walletArray = new RegExp(`\\[\\s*(?:${byte}\\s*,\\s*){63}${byte}\\s*\\]`);
const secretAssignment =
  /\b[\w]*secret[\w]*["']?\s*[:=]\s*["'`]?([1-9A-HJ-NP-Za-km-z]{64,88})(?![\w])/i;

export function containsKeyMaterial(text: string): boolean {
  return walletArray.test(text) || secretAssignment.test(text);
}

function envFile(file: string): boolean {
  const name = basename(file);
  return name.startsWith(".env") && name !== ".env.example";
}

export function scanRepository(cwd: string): string[] {
  function git(...args: string[]): string {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 128 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  }

  const paths = (output: string) => output.split("\0").filter(Boolean);
  const issues: string[] = [];
  const workingFiles = paths(git("ls-files", "--cached", "--others", "--exclude-standard", "-z"));

  for (const file of workingFiles) {
    const path = resolve(cwd, file);
    if (envFile(file)) issues.push(`environment file · ${file}`);
    if (existsSync(path) && lstatSync(path).isFile() && containsKeyMaterial(readFileSync(path, "utf8"))) {
      issues.push(`working tree · ${file}`);
    }
  }
  for (const file of paths(git("diff", "--cached", "--name-only", "--diff-filter=ACMRT", "-z"))) {
    if (containsKeyMaterial(git("show", `:${file}`))) issues.push(`staged · ${file}`);
  }

  const history = git("log", "--all", "--format=", "--name-only", "--diff-filter=A", "-z", "--", ".env*", ":(glob)**/.env*");
  for (const file of new Set(paths(history))) {
    if (envFile(file)) issues.push(`committed environment file · ${file}`);
  }
  return issues;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const issues = scanRepository(process.cwd());
  if (issues.length > 0) {
    console.error("Secret scan found files requiring review:\n" + issues.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("Secret scan passed.");
  }
}
