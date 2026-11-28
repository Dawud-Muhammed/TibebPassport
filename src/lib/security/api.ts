import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getServerEnv } from "@/lib/env";

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function readJson<T>(
  request: Request,
  schema: z.ZodType<T>,
  maxBytes = 16_384,
): Promise<T> {
  if (
    request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase() !==
    "application/json"
  ) {
    throw new ApiError(415, "JSON_REQUIRED", "Send this request as JSON.");
  }
  const tooLarge = () =>
    new ApiError(
      413,
      "BODY_TOO_LARGE",
      "The submitted content exceeds the size limit.",
    );
  if (Number(request.headers.get("content-length")) > maxBytes)
    throw tooLarge();
  const reader = request.body?.getReader();
  if (!reader)
    throw new ApiError(400, "EMPTY_BODY", "This request needs a body.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw tooLarge();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  let input: unknown;
  try {
    input = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)),
    ) as unknown;
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Enter valid JSON text.");
  }
  return schema.parse(input);
}

export function publicError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error instanceof z.ZodError)
    return new ApiError(
      400,
      "INVALID_INPUT",
      "Check the address and submitted fields.",
    );
  const message = error instanceof Error ? error.message : "";
  if (/insufficient|pay transaction fees|no prior credit/i.test(message))
    return new ApiError(
      409,
      "INSUFFICIENT_FUNDS",
      "Fund the wallet with Devnet test SOL and retry.",
    );
  if (/already.sold|item.not.listed/i.test(message))
    return new ApiError(
      409,
      "NOT_AVAILABLE",
      "This passport is no longer available.",
    );
  return new ApiError(
    503,
    "SERVICE_UNAVAILABLE",
    "The service could not finish this request. Try again.",
  );
}

export async function api(
  request: Request,
  handler: () => Promise<Response> | Response,
): Promise<Response> {
  const requestId = randomUUID();
  const origin = request.headers.get("origin");
  let allowed = false;
  let response: Response;
  let outcome = "OK";
  try {
    const site = getServerEnv().NEXT_PUBLIC_APP_URL;
    allowed = origin === site;
    const write = !["GET", "HEAD", "OPTIONS"].includes(request.method);
    if ((origin !== null || write) && !allowed)
      throw new ApiError(
        403,
        "ORIGIN_DENIED",
        "Open this action from the Tibeb Passport site.",
      );
    response = await handler();
  } catch (error) {
    const failure = publicError(error);
    outcome = failure.code;
    response = Response.json(
      { error: { code: failure.code, message: failure.message } },
      { status: failure.status },
    );
  }
  response.headers.set("x-request-id", requestId);
  response.headers.set("cache-control", "no-store");
  response.headers.append("vary", "Origin");
  if (allowed && origin)
    response.headers.set("access-control-allow-origin", origin);
  console.info(
    JSON.stringify({
      requestId,
      method: request.method,
      status: response.status,
      outcome,
    }),
  );
  return response;
}
