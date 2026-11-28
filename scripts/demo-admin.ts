import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { parseEnv } from "node:util";
import { z } from "zod";
import { createDemoCredential } from "../src/lib/identity/demo-password";

const variable = "TIBEB_DEMO_ADMIN_CREDENTIAL";
const envPath = resolve(".env.local");
const privateFile = resolve(".keys/demo-admin.txt");

async function readOptional(path: string) {
  try {
    return await readFile(path, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return "";
    throw error;
  }
}

async function savePrivate(path: string, content: string) {
  const tmp = path + "." + randomUUID() + ".tmp";
  try {
    await writeFile(tmp, content, { mode: 0o600, flag: "wx" });
    await rename(tmp, path);
  } finally {
    await rm(tmp, { force: true });
  }
}

function setVariable(text: string, key: string, value: string) {
  const line = new RegExp(
    "^[ \\t]*(?:export[ \\t]+)?" + key + "[ \\t]*=.*$",
    "gm",
  );
  const newline = text.includes("\r\n") ? "\r\n" : "\n";
  return (
    text.replace(line, "").trimEnd() + newline + key + "=" + value + newline
  );
}

async function run() {
  const local = await readOptional(envPath);
  const previous = await readOptional(privateFile);
  const rotate = process.argv.includes("--rotate");
  const credentials = parseEnv(local);
  if (!rotate && (previous || credentials[variable])) {
    if (
      previous &&
      credentials[variable] &&
      previous.split(/\r?\n/).includes(credentials[variable])
    ) {
      console.log(
        "Your demo login is already set up. Open .keys/demo-admin.txt in VS Code.",
      );
      return;
    }
    throw new Error(
      "Existing demo settings were found. Run pnpm admin:setup --rotate to replace them.",
    );
  }
  if (credentials.SOLANA_CLUSTER && credentials.SOLANA_CLUSTER !== "devnet")
    throw new Error(
      "Demo sign-in requires SOLANA_CLUSTER=devnet in .env.local.",
    );
  const prompt = createInterface({ input: stdin, output: stdout });
  let email: string;
  try {
    email = (await prompt.question("Which email will you use to sign in? "))
      .trim()
      .toLowerCase();
  } finally {
    prompt.close();
  }
  if (!z.email().max(254).safeParse(email).success)
    throw new Error(
      "Enter a complete email address and run the command again.",
    );
  const result = await createDemoCredential(email);
  const note = [
    "Tibeb demo administrator — keep this file private",
    "",
    "1. Sign in at /admin/login with this email and password.",
    "Email",
    result.email,
    "Password",
    result.password,
    "",
    "2. For Vercel, open tibeb-passport → Settings → Environment Variables.",
    "Choose Production. Add one variable, then redeploy.",
    "Variable name",
    variable,
    "Variable value",
    result.credential,
    "",
    "Locally, restart pnpm dev and open /admin/login.",
    "To rotate your password, run pnpm admin:setup --rotate.",
    "",
  ].join("\n");
  let updated = setVariable(local, variable, result.credential);
  if (!credentials.SOLANA_CLUSTER)
    updated = setVariable(updated, "SOLANA_CLUSTER", "devnet");
  await mkdir(dirname(privateFile), { recursive: true, mode: 0o700 });
  // Keep the generated login available if updating .env.local fails.
  await savePrivate(privateFile, note);
  await savePrivate(envPath, updated);
  console.log(
    "Done. Open .keys/demo-admin.txt in VS Code for your password and Vercel setting. Restart pnpm dev to use it locally.",
  );
}

run().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Setup could not finish.",
  );
  process.exitCode = 1;
});
