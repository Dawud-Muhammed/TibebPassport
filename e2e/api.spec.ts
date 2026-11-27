import { expect, test } from "@playwright/test";
test("public API validates paths and emits a printable passport QR", async ({
  request,
}) => {
  const qr = await request.get("/api/qr/11111111111111111111111111111111");
  expect(qr.ok()).toBe(true);
  expect(qr.headers()["content-type"]).toContain("image/svg+xml");
  expect(await qr.text()).toContain("<svg");
  for (const path of [
    "/api/metadata/missing-id",
    "/api/media/missing-id",
    "/api/qr/not-an-address",
  ]) {
    const res = await request.get(path);
    expect(res.status()).toBe(path.includes("/qr/") ? 400 : 404);
    expect(await res.json()).toMatchObject({
      error: { code: expect.any(String), message: expect.any(String) },
    });
    expect(res.headers()["x-request-id"]).toBeTruthy();
  }
});
