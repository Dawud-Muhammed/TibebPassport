import { afterEach, expect, it, vi } from "vitest";
import { verifyArchive } from "./story-archive";
afterEach(() => vi.unstubAllGlobals());
const id = "y".repeat(43),
  bytes = Buffer.from('{"name":"ሥራ","description":"a"}');
const status = () =>
  Response.json({ block_height: 100, number_of_confirmations: 12 });
it("accepts the confirmed native transaction carrying the exact exported UTF-8 data", async () => {
  const get = vi
    .fn()
    .mockResolvedValueOnce(status())
    .mockResolvedValueOnce(new Response(bytes.toString("base64url")));
  vi.stubGlobal("fetch", get);
  await verifyArchive(id, bytes);
  expect(get.mock.calls.map((c) => String(c[0]))).toEqual([
    "https://arweave.net/tx/" + id + "/status",
    "https://arweave.net/tx/" + id + "/data",
  ]);
  expect(get.mock.calls.every((c) => c[1].redirect === "error")).toBe(true);
});
it("rejects changed bytes, a pending transaction, excess data, and an arbitrary URL", async () => {
  const get = vi.fn();
  vi.stubGlobal("fetch", get);
  await expect(verifyArchive("https://example.com/a", bytes)).rejects.toThrow();
  expect(get).not.toHaveBeenCalled();
  get.mockResolvedValueOnce(new Response("", { status: 202 }));
  await expect(verifyArchive(id, bytes)).rejects.toThrow();
  get
    .mockResolvedValueOnce(status())
    .mockResolvedValueOnce(new Response("aaaa"));
  await expect(verifyArchive(id, bytes)).rejects.toThrow(/differs/);
  get
    .mockResolvedValueOnce(status())
    .mockResolvedValueOnce(new Response("a".repeat(1024)));
  await expect(verifyArchive(id, bytes)).rejects.toThrow();
});
