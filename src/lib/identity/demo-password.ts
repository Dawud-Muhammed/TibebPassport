import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const emailSchema = z.email().max(254);
const packed = /^v1\.([A-Za-z0-9_-]{3,340})\.([a-f0-9]{32})\.([a-f0-9]{64})$/;
const generatedPassword = /^[A-Za-z0-9_-]{32}$/;

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      Buffer.from(salt, "hex"),
      32,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}

export async function createDemoCredential(input: string) {
  const email = emailSchema.parse(input.trim().toLowerCase());
  const password = randomBytes(24).toString("base64url");
  const salt = randomBytes(16).toString("hex");
  const hash = await derive(password, salt);
  return {
    email,
    password,
    credential: [
      "v1",
      Buffer.from(email).toString("base64url"),
      salt,
      hash.toString("hex"),
    ].join("."),
  };
}

export function parseDemoCredential(setting?: string) {
  const fields = packed.exec(setting || "");
  if (!fields) return null;
  const bytes = Buffer.from(fields[1]!, "base64url");
  const email = emailSchema.safeParse(bytes.toString("utf8"));
  if (
    !email.success ||
    email.data !== email.data.toLowerCase() ||
    bytes.toString("base64url") !== fields[1]
  )
    return null;
  return { email: email.data, salt: fields[2]!, hash: fields[3]! };
}

export async function matchesDemoCredential(
  credential: NonNullable<ReturnType<typeof parseDemoCredential>>,
  email: unknown,
  password: unknown,
) {
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    typeof password !== "string" ||
    !generatedPassword.test(password)
  )
    return false;
  const key = await derive(password, credential.salt);
  return (
    timingSafeEqual(key, Buffer.from(credential.hash, "hex")) &&
    email.trim().toLowerCase() === credential.email
  );
}
