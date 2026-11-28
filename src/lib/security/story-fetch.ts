import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { z } from "zod";

const privateRanges = new BlockList();
for (const [network, bits] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const)
  privateRanges.addSubnet(network, bits, "ipv4");
const globalV6 = new BlockList();
globalV6.addSubnet("2000::", 3, "ipv6");
for (const [network, bits] of [
  ["2001::", 32],
  ["2001:db8::", 32],
  ["2002::", 16],
] as const)
  privateRanges.addSubnet(network, bits, "ipv6");

export class UnsafeStoryError extends Error {}

function publicAddress(ip: string) {
  const type = isIP(ip) === 6 ? "ipv6" : "ipv4";
  return (
    Boolean(isIP(ip)) &&
    (type !== "ipv6" || globalV6.check(ip, type)) &&
    !privateRanges.check(ip, type)
  );
}
function loopback(ip: string) {
  return ip === "127.0.0.1" || ip === "::1";
}

export function allowLocalStories(
  source: Record<string, string | undefined> = process.env,
) {
  return !source.VERCEL && Boolean(source.NEXT_PUBLIC_APP_URL);
}

export function storyUrl(value: string, origin: string, allowLocal: boolean) {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new UnsafeStoryError("Invalid story address.");
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  const local = allowLocal && (hostname === "localhost" || loopback(hostname));
  if (
    url.origin !== origin ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/^\/api\/metadata\/[\w-]{1,80}$/.test(url.pathname) ||
    (url.protocol !== "https:" && !(local && url.protocol === "http:")) ||
    (!local &&
      (hostname === "localhost" ||
        (isIP(hostname) && !publicAddress(hostname))))
  ) {
    throw new UnsafeStoryError(
      "The story must be hosted on this passport site.",
    );
  }
  return { url, local };
}

class TemporaryReadError extends Error {}
const temporaryNetworkCodes = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ECONNABORTED",
  "ETIMEDOUT",
  "EPIPE",
  "EAI_AGAIN",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "ERR_STREAM_PREMATURE_CLOSE",
]);
function canRetry(error: unknown) {
  return (
    error instanceof TemporaryReadError ||
    (error instanceof Error &&
      "code" in error &&
      temporaryNetworkCodes.has(String(error.code)))
  );
}

export async function fetchStoryText(
  value: string,
  origin: string,
  allowLocal = allowLocalStories(),
) {
  const { url, local } = storyUrl(value, origin, allowLocal);
  const deadline = AbortSignal.timeout(6000);
  const firstAttempt = AbortSignal.timeout(5000);
  try {
    return await readStory(
      url,
      local,
      AbortSignal.any([deadline, firstAttempt]),
    );
  } catch (error) {
    if (
      deadline.aborted ||
      error instanceof UnsafeStoryError ||
      (!canRetry(error) &&
        !(
          firstAttempt.aborted &&
          error instanceof Error &&
          error.name === "AbortError"
        ))
    )
      throw error;
    await delay(100, undefined, { signal: deadline });
    return readStory(url, local, deadline);
  }
}

function readStory(url: URL, local: boolean, signal: AbortSignal) {
  const client = url.protocol === "https:" ? https : http;
  const max = 65_536;
  return new Promise<string>((resolve, reject) => {
    const req = client.get(
      url,
      {
        // Use this resolver for the actual socket. A second DNS lookup could return another address.
        lookup(hostname, options, callback) {
          lookup(hostname, { all: true, verbatim: true }, (error, results) => {
            if (error) {
              callback(error, "", 0);
              return;
            }
            const valid = results.filter(({ address }) =>
              local ? loopback(address) : publicAddress(address),
            );
            if (!valid.length || valid.length !== results.length) {
              callback(
                new UnsafeStoryError(
                  "The metadata host resolved to a restricted address.",
                ),
                "",
                0,
              );
              return;
            }
            const first = valid[0]!;
            if (options.all) callback(null, valid);
            else callback(null, first.address, first.family);
          });
        },
        agent: false,
        signal,
        headers: { Accept: "application/json", "Accept-Encoding": "identity" },
      },
      (response) => {
        if (response.statusCode !== 200) {
          response.destroy();
          reject(
            response.statusCode &&
              response.statusCode >= 300 &&
              response.statusCode < 400
              ? new UnsafeStoryError(
                  "Redirected story documents are not accepted.",
                )
              : response.statusCode === 429 ||
                  (response.statusCode !== undefined &&
                    response.statusCode >= 500 &&
                    response.statusCode < 600)
                ? new TemporaryReadError(
                    "The story server is temporarily unavailable.",
                  )
                : new Error("Could not read the story document."),
          );
          return;
        }
        if (
          !/^application\/(?:[a-z0-9.+-]+\+)?json(?:;|$)/i.test(
            response.headers["content-type"] ?? "",
          ) ||
          Number(response.headers["content-length"] ?? 0) > max
        ) {
          response.destroy();
          reject(
            new UnsafeStoryError("Unexpected story document type or size."),
          );
          return;
        }
        let length = 0;
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => {
          length += chunk.byteLength;
          if (length > max) {
            reject(new UnsafeStoryError("Story document exceeds 64 KB."));
            response.destroy();
          } else chunks.push(chunk);
        });
        response.on("error", reject);
        response.on("aborted", () =>
          reject(new TemporaryReadError("Story stream was interrupted.")),
        );
        response.on("end", () =>
          resolve(Buffer.concat(chunks).toString("utf8")),
        );
      },
    );
    req.on("error", reject);
  });
}

const rawStorySchema = z.looseObject({
  tibeb: z.record(z.string(), z.unknown()),
});

export function isRawStory(
  value: unknown,
): value is z.infer<typeof rawStorySchema> {
  return rawStorySchema.safeParse(value).success;
}
