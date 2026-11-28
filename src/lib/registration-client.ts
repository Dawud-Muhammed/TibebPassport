import { z } from "zod";
import {
  registrationEvent,
  registrationFailure,
  registrationResult,
  type RegistrationStep,
} from "./domain/registration-events";

export class RegistrationError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function submitWithProgress(
  payload: unknown,
  onProgress: (step: RegistrationStep) => void,
) {
  const response = await fetch("/api/items", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/x-ndjson",
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const error = z
      .object({ error: registrationFailure })
      .parse(await response.json()).error;
    throw new RegistrationError(error.code, error.message);
  }
  if (!response.headers.get("content-type")?.includes("application/x-ndjson"))
    return registrationResult.parse(await response.json());
  const reader = response.body
    ?.pipeThrough(new TextDecoderStream())
    .getReader();
  if (!reader)
    throw new RegistrationError(
      "INTERRUPTED",
      "Retry this draft to recover the registration.",
    );
  let buffer = "";
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      buffer += part.value;
      if (buffer.length > 16_384)
        throw new Error("Unexpected registration response.");
      const rows = buffer.split("\n");
      buffer = rows.pop() ?? "";
      for (const row of rows) {
        const event = registrationEvent.parse(JSON.parse(row));
        if (event.type === "progress") onProgress(event.step);
        if (event.type === "recorded") return event.record;
        if (event.type === "error")
          throw new RegistrationError(event.error.code, event.error.message);
      }
    }
    throw new RegistrationError(
      "INTERRUPTED",
      "Retry this draft to recover the registration.",
    );
  } finally {
    reader.releaseLock();
  }
}
