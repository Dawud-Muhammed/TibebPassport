import { EventEmitter } from "node:events";
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { PassportStory } from "@/components/passport-actions";
import {
  allowLocalStories,
  fetchStoryText,
  UnsafeStoryError,
} from "./story-fetch";

const dns = vi.hoisted(() => ({ lookup: vi.fn() }));
vi.mock("node:dns", () => dns);
// Run the application's socket resolver against supplied records without opening a network connection.
vi.mock("node:https", () => ({
  default: {
    get: (
      url: URL,
      options: {
        lookup: (
          host: string,
          options: { all: boolean },
          callback: (error: Error | null) => void,
        ) => void;
      },
    ) => {
      const request = new EventEmitter();
      queueMicrotask(() =>
        options.lookup(url.hostname, { all: true }, (error) =>
          request.emit(
            "error",
            error ?? new Error("Resolver accepted restricted records"),
          ),
        ),
      );
      return request;
    },
  },
}));
beforeEach(() => { dns.lookup.mockReset(); });

it("rejects the whole DNS result before opening a socket if any address is restricted", async () => {
  dns.lookup.mockImplementation(
    (
      _host,
      _options,
      callback: (
        reason: null,
        results: { address: string; family: number }[],
      ) => void,
    ) => {
      callback(null, [
        { address: "2001:4860:4860::8888", family: 6 },
        { address: "192.168.1.1", family: 4 },
      ]);
    },
  );
  const origin = "https://tibeb.invalid";
  await expect(
    fetchStoryText(origin + "/api/metadata/sample", origin, false),
  ).rejects.toBeInstanceOf(UnsafeStoryError);
  expect(dns.lookup).toHaveBeenCalledOnce();
  expect(
    allowLocalStories({
      VERCEL: "1",
      NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    }),
  ).toBe(false);
});

it("renders maker-authored angle brackets as story text", () => {
  const html = renderToStaticMarkup(
    <PassportStory story={{ en: "Threads <warp> & weft" }} locale="en" />,
  );
  expect(html).toContain("Threads &lt;warp&gt; &amp; weft");
  expect(html).not.toContain("<warp>");
});
