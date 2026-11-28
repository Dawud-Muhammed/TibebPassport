import "server-only";
import { z } from "zod";
import { ApiError } from "@/lib/security/api";

async function bytesFromGateway(path: string, limit: number) {
  const response = await fetch(new URL(path, "https://arweave.net"), {
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(6500),
  });
  const failure = () =>
    new ApiError(
      409,
      "ARCHIVE_UNAVAILABLE",
      "This archive is unavailable or still waiting for confirmation.",
    );
  if (
    response.status !== 200 ||
    !response.body ||
    Number(response.headers.get("content-length")) > limit
  ) {
    await response.body?.cancel();
    throw failure();
  }
  const reader = response.body.getReader(),
    chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) {
        await reader.cancel();
        throw failure();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks);
}
// Only confirmed native Arweave transactions with the exact UTF-8 document.
export async function verifyArchive(value: string, expected: Buffer) {
  const id = z
    .string()
    .regex(/^[A-Za-z0-9_-]{43}$/)
    .parse(value);
  if (expected.length > 65_536)
    throw new ApiError(400, "ARCHIVE_SIZE", "The signed story is too large.");
  const status = await bytesFromGateway("/tx/" + id + "/status", 2048);
  const confirmed = z
    .object({
      number_of_confirmations: z.int().positive(),
      block_height: z.int().nonnegative(),
    })
    .safeParse(JSON.parse(status.toString("utf8")));
  if (!confirmed.success)
    throw new ApiError(
      409,
      "ARCHIVE_PENDING",
      "The archive has not been confirmed.",
    );
  const encoded = await bytesFromGateway(
    "/tx/" + id + "/data",
    Math.ceil((expected.length * 4) / 3),
  );
  if (!encoded.equals(Buffer.from(expected.toString("base64url"), "ascii")))
    throw new ApiError(
      409,
      "ARCHIVE_MISMATCH",
      "The archive differs from the signed file. Upload the original download.",
    );
}
