import { readFile } from "node:fs/promises";
import { isDeepStrictEqual, parseEnv } from "node:util";
import { z } from "zod";
import { initialState, stateSchema } from "../src/lib/identity/model";
import { invokedDirectly } from "./command";

const identityKey = "tibeb:private:v1:identity";
const liveOrigin = "https://tibeb-passport.vercel.app";

export function onlyDemoAdministrator(raw: string) {
  const original = JSON.parse(raw);
  const checked = stateSchema.safeParse(original);
  if (!checked.success) throw new Error("Unrecognized account store.");
  const admins = Object.values(checked.data.users).filter(
    (user) => user.role === "admin",
  );
  if (admins.length !== 1 || !admins[0]?.demoAdmin)
    throw new Error(
      "The store must have exactly one administrator with demo sign-in enabled.",
    );
  const id = admins[0].id;
  if (original.users[id]?.id !== id)
    throw new Error("The administrator record has an inconsistent ID.");
  const clean = initialState();
  // Copy the original row verbatim, including any profile fields introduced after this command.
  clean.users[id] = original.users[id];
  return clean;
}

// Inspect or change both application namespaces in a single Redis operation.
// The comparison also protects a concurrent admin profile edit or sign-in.
const resetScript = `
if redis.call('GET',KEYS[1]) ~= ARGV[1] then return {-1,0} end
local public=redis.call('KEYS','{tibeb:v1}:*')
local private=redis.call('KEYS','tibeb:private:v1:*')
if ARGV[3] == 'apply' then
  redis.call('SET',KEYS[1],ARGV[2])
  for _,k in ipairs(public) do redis.call('DEL',k) end
  for _,k in ipairs(private) do if k ~= KEYS[1] then redis.call('DEL',k) end end
end
return {#public,#private-1}`;

async function run() {
  const args = process.argv.slice(2);
  if (args.length && !(args.length === 1 && args[0] === "--apply"))
    throw new Error(
      "Use no arguments to preview, or --apply to reset the live demo.",
    );
  const apply = args[0] === "--apply";
  const settings = parseEnv(await readFile(".vercel/release.env", "utf8"));
  const endpoint = z
    .url({ protocol: /^https$/ })
    .safeParse(settings.UPSTASH_REDIS_REST_URL);
  if (
    settings.NEXT_PUBLIC_APP_URL !== liveOrigin ||
    !endpoint.success ||
    !settings.UPSTASH_REDIS_REST_TOKEN
  )
    throw new Error(
      "Check the live site address and both Upstash settings in .vercel/release.env.",
    );
  async function redis(command: (number | string)[]) {
    const response = await fetch(endpoint.data!, {
      method: "POST",
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      headers: {
        authorization: "Bearer " + settings.UPSTASH_REDIS_REST_TOKEN,
        "content-type": "application/json",
      },
      body: JSON.stringify(command),
    });
    const result = z
      .object({ result: z.unknown(), error: z.string().optional() })
      .safeParse(await response.json());
    if (!response.ok || !result.success || result.data.error)
      throw new Error(
        "Upstash could not confirm the command. Run the preview to inspect the current state.",
      );
    return result.data.result;
  }
  async function identity() {
    const result = await redis(["GET", identityKey]);
    if (typeof result !== "string")
      throw new Error("No saved administrator account was found.");
    return result;
  }
  async function execute(
    raw: string,
    clean: string,
    mode: "preview" | "apply",
  ) {
    const [publicKeys, otherPrivateKeys] = z
      .tuple([z.number(), z.number()])
      .parse(
        await redis(["EVAL", resetScript, 1, identityKey, raw, clean, mode]),
      );
    if (publicKeys < 0)
      throw new Error("The account store changed. Run the preview again.");
    return { publicKeys, otherPrivateKeys };
  }
  const raw = await identity();
  const clean = onlyDemoAdministrator(raw);
  const counts = await execute(
    raw,
    JSON.stringify(clean),
    apply ? "apply" : "preview",
  );
  console.log(
    "Tibeb production store:",
    counts.publicKeys,
    "public keys and",
    counts.otherPrivateKeys,
    "other private keys",
    apply ? "cleared." : "would be cleared.",
  );
  if (!apply) {
    console.log(
      "One existing demo administrator would be kept. Other accounts, sessions and history would be erased. Preview only.",
    );
    return;
  }
  const after = await identity();
  const remaining = await execute(after, after, "preview");
  if (
    !isDeepStrictEqual(JSON.parse(after), clean) ||
    remaining.publicKeys ||
    remaining.otherPrivateKeys
  )
    throw new Error(
      "New activity or an incomplete reset was found in the verification read. Inspect the store before using it.",
    );
  console.log(
    "Verified one unchanged administrator record and no other Tibeb records.",
  );
}

if (invokedDirectly(import.meta.url)) {
  run().catch((error: unknown) => {
    console.error(
      error instanceof Error ? error.message : "Could not complete the reset.",
    );
    process.exitCode = 1;
  });
}
