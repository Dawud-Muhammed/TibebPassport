import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync, readdirSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";
import { parseEnv } from "node:util";
import { pathToFileURL } from "node:url";
import bs58 from "bs58";
import nacl from "tweetnacl";

const byte = "(?:25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])";
const walletArray = new RegExp(
  `\\[\\s*(?:${byte}\\s*,\\s*){63}${byte}\\s*\\]`,
  "g",
);
const secretAssignment =
  /\b[\w]*secret[\w]*["']?\s*[:=]\s*["'`]?([1-9A-HJ-NP-Za-km-z]{64,88})(?![\w])/i;
const secretNames = [
  "COOP_SECRET_KEY",
  "DEMO_BUYER_SECRET_KEY",
  "FORGER_SECRET_KEY",
  "SESSION_SECRET",
  "COOP_ACCESS_CODE",
  "UPSTASH_REDIS_REST_TOKEN",
  "VERCEL_TOKEN",
  "CHAPA_SECRET_KEY",
  "CHAPA_WEBHOOK_SECRET",
  "PASSPORT_CUSTODY_SECRET",
  "TIBEB_PRIVATE_DATA_KEY",
  "TWILIO_AUTH_TOKEN",
  "TIBEB_DEMO_ADMIN_CREDENTIAL",
  "RESEND_API_KEY",
  "CRON_SECRET",
];

export function containsKeyMaterial(text: string, bundle = false): boolean {
  if (
    secretAssignment.test(text) ||
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text) ||
    /\b(?:SESSION_SECRET|UPSTASH_REDIS_REST_TOKEN|VERCEL_TOKEN)["']?\s*[:=]\s*["']?[A-Za-z0-9_+/.=-]{32,}/.test(
      text,
    )
  )
    return true;
  for (const [match] of text.matchAll(walletArray)) {
    if (!bundle) return true;
    // Dependencies ship numeric tables. A genuine Ed25519 key includes its matching public half.
    const bytes = Uint8Array.from(JSON.parse(match) as number[]);
    const derived = nacl.sign.keyPair.fromSeed(bytes.slice(0, 32));
    if (Buffer.from(derived.publicKey).equals(bytes.slice(32))) return true;
  }
  return false;
}

function envFile(file: string) {
  const name = basename(file);
  return (
    (name === ".env" || name.startsWith(".env.")) && name !== ".env.example"
  );
}

function configuredSecrets(cwd: string) {
  const needles = new Map<string, Buffer>();
  function add(value: string | Buffer) {
    const bytes = Buffer.from(value);
    if (bytes.length) needles.set(bytes.toString("base64"), bytes);
  }
  function addWallet(encoded: string) {
    let bytes: Uint8Array;
    try {
      if (encoded.startsWith("[")) {
        const array: unknown = JSON.parse(encoded);
        if (
          !Array.isArray(array) ||
          array.length !== 64 ||
          !array.every((v) => Number.isInteger(v) && v >= 0 && v <= 255)
        )
          return;
        bytes = Uint8Array.from(array);
      } else bytes = bs58.decode(encoded);
    } catch {
      return;
    }
    if (bytes.length !== 64) return;
    for (const secret of [
      Buffer.from(bytes),
      Buffer.from(bytes.slice(0, 32)),
    ]) {
      add(secret);
      add(bs58.encode(secret));
      add(secret.toString("base64"));
      add(secret.toString("hex"));
      add(JSON.stringify(Array.from(secret)));
    }
  }
  const sources: Record<string, string | undefined>[] = [process.env];
  for (const file of readdirSync(cwd, { withFileTypes: true })) {
    if (file.isFile() && envFile(file.name)) {
      sources.push(parseEnv(readFileSync(join(cwd, file.name), "utf8")));
    }
  }
  for (const source of sources)
    for (const name of secretNames) {
      const value = source[name];
      if (!value) continue;
      add(value);
      if (name.endsWith("_SECRET_KEY")) addWallet(value);
    }
  // Providers may put private credentials in an RPC path or query. The public origin is intentionally visible in CSP.
  for (const source of sources) {
    if (!source.SOLANA_RPC_URL) continue;
    const endpoint = URL.parse(source.SOLANA_RPC_URL);
    if (!endpoint) continue;
    if (endpoint.password) add(endpoint.password);
    for (const [key, value] of endpoint.searchParams) {
      if (/key|token|secret|auth|password/i.test(key) && value) add(value);
    }
    for (const segment of endpoint.pathname.split("/")) {
      if (/^[a-z0-9_-]{24,}$/i.test(segment)) add(segment);
    }
  }
  const keyDir = join(cwd, ".keys");
  if (existsSync(keyDir) && lstatSync(keyDir).isDirectory()) {
    for (const key of readdirSync(keyDir, { withFileTypes: true })) {
      if (key.isFile() && key.name === "demo-admin.txt") {
        const note = readFileSync(join(keyDir, key.name), "utf8");
        const password = /^Password\r?\n([A-Za-z0-9_-]{32})(?:\r?$)/m.exec(
          note,
        )?.[1];
        if (password) add(password);
      }
      if (key.isFile() && key.name.endsWith(".keypair.json"))
        addWallet(readFileSync(join(keyDir, key.name), "utf8").trim());
    }
  }
  return [...needles.values()];
}

function hasMaterial(content: Buffer, needles: Buffer[], bundle = false) {
  if (needles.some((needle) => content.includes(needle))) return true;
  // Bound the text heuristics to text files. Exact secret bytes above apply to every file.
  return (
    !content.includes(0) &&
    containsKeyMaterial(content.toString("utf8"), bundle)
  );
}

function clientFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name);
    if (entry.isDirectory()) return clientFiles(file);
    return entry.isFile() ? [file] : [];
  });
}

function safeIssue(issue: string, needles: Buffer[]) {
  const name = Buffer.from(issue);
  return needles.some((needle) => name.includes(needle))
    ? "secret material found · filename withheld"
    : issue;
}

export function scanClientBundles(
  cwd: string,
  required = false,
  needles = configuredSecrets(cwd),
) {
  const root = join(cwd, ".next", "static");
  if (!existsSync(root))
    return required ? ["missing client build · .next/static"] : [];
  const files = clientFiles(root);
  if (required && !files.some((file) => file.endsWith(".js")))
    return ["missing client JavaScript · .next/static"];
  return files
    .filter((file) => hasMaterial(readFileSync(file), needles, true))
    .map((file) => safeIssue("client build · " + relative(cwd, file), needles));
}

export function scanRepository(cwd: string): string[] {
  function git(args: string[], input?: string) {
    return execFileSync("git", args, {
      cwd,
      input,
      maxBuffer: 128 * 1024 * 1024,
      stdio: ["pipe", "pipe", "pipe"],
    });
  }
  const paths = (output: Buffer) =>
    output.toString("utf8").split("\0").filter(Boolean);
  const issues: string[] = [];
  const needles = configuredSecrets(cwd);
  for (const file of paths(
    git(["ls-files", "--cached", "--others", "--exclude-standard", "-z"]),
  )) {
    if (envFile(file)) issues.push("environment file · " + file);
    const path = resolve(cwd, file);
    if (
      existsSync(path) &&
      lstatSync(path).isFile() &&
      hasMaterial(readFileSync(path), needles)
    )
      issues.push("working tree · " + file);
  }
  for (const file of paths(
    git(["diff", "--cached", "--name-only", "--diff-filter=ACMRT", "-z"]),
  )) {
    if (hasMaterial(git(["show", ":" + file]), needles))
      issues.push("staged · " + file);
  }
  const envHistory = git([
    "log",
    "--all",
    "--reflog",
    "--format=",
    "--name-only",
    "-z",
    "--",
    ".env*",
    ":(glob)**/.env*",
  ]);
  for (const file of new Set(paths(envHistory)))
    if (envFile(file)) issues.push("committed environment file · " + file);

  // Object IDs are safe to report even if the filename or blob happens to contain a credential.
  const objects = git([
    "rev-list",
    "--objects",
    "--no-object-names",
    "--all",
    "--reflog",
  ]).toString("ascii");
  if (objects) {
    const types = git(
      ["cat-file", "--batch-check=%(objectname) %(objecttype)"],
      objects,
    ).toString("ascii");
    const ids = types
      .trim()
      .split("\n")
      .filter((line) => line.endsWith(" blob"))
      .map((line) => line.split(" ")[0]!);
    for (const id of ids) {
      if (hasMaterial(git(["cat-file", "blob", id]), needles))
        issues.push("history blob · " + id);
    }
  }
  return [...issues, ...scanClientBundles(cwd, false, needles)].map((issue) =>
    safeIssue(issue, needles),
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  const cwd = process.cwd();
  try {
    const issues = process.argv.includes("--client-only")
      ? scanClientBundles(cwd, true)
      : scanRepository(cwd);
    if (issues.length) {
      console.error(
        "Secret scan found files requiring review:\n" + issues.join("\n"),
      );
      process.exitCode = 1;
    } else
      console.log(
        process.argv.includes("--client-only")
          ? "Built client secret scan passed."
          : "Repository secret scan passed.",
      );
  } catch {
    console.error("Secret scan could not inspect every requested file.");
    process.exitCode = 1;
  }
}
