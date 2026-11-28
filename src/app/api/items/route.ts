import { api, publicError, readJson } from "@/lib/security/api";
import {
  registrationSchema,
  submitRegistration,
} from "@/lib/security/registration";
import { requireCooperative } from "@/lib/security/session";
import type { z } from "zod";
import type { registrationEvent } from "@/lib/domain/registration-events";

export function POST(request: Request) {
  return api(request, async () => {
    await requireCooperative(request);
    const data = await readJson(request, registrationSchema, 225_000);
    if (request.headers.get("accept") !== "application/x-ndjson") {
      return Response.json(await submitRegistration(request, data), {
        status: 201,
      });
    }
    // A disconnect stops progress delivery. The immutable request ID still lets
    // the original operation finish and the operator recover its result.
    let cancelled = false;
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        function send(event: z.infer<typeof registrationEvent>) {
          if (!cancelled)
            controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        }
        void submitRegistration(request, data, (step) =>
          send({ type: "progress", step }),
        )
          .then((record) => send({ type: "recorded", record }))
          .catch((error: unknown) => {
            const { code, message } = publicError(error);
            send({ type: "error", error: { code, message } });
          })
          .finally(() => {
            if (!cancelled) controller.close();
          });
      },
      cancel() {
        cancelled = true;
      },
    });
    return new Response(stream, {
      headers: {
        "content-type": "application/x-ndjson; charset=utf-8",
        "x-accel-buffering": "no",
      },
    });
  });
}
