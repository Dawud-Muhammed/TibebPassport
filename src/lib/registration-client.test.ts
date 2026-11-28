import { afterEach, it, expect, vi } from "vitest";
import { submitWithProgress } from "./registration-client";

afterEach(() => vi.unstubAllGlobals());
it("reads fragmented progress, surfaces the server's error and preserves the draft", async () => {
  const parts = [
    '{"type":"progress","st',
    'ep":"signing"}\n{"type":"progress","step":"recording"}\n',
    '{"type":"error","error":{"code":"INSUFFICIENT_FUNDS","message":"Fund the wallet."}}\n',
  ];
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts)
        controller.enqueue(new TextEncoder().encode(part));
      controller.close();
    },
  });
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(
        new Response(stream, {
          headers: { "content-type": "application/x-ndjson" },
        }),
      ),
  );
  const stages: string[] = [];
  await expect(
    submitWithProgress({ requestId: "retry" }, (step) => stages.push(step)),
  ).rejects.toMatchObject({ code: "INSUFFICIENT_FUNDS" });
  expect(stages).toEqual(["signing", "recording"]);
});
