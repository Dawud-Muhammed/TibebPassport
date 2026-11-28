import { randomBytes } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  accountForSession,
  beginLogin,
  beginLink,
  finishCode,
  currentAccount,
  endSession,
  signInDemoAdmin,
  pendingChallenge,
  updateProfile,
} from "./session";
import { createDemoCredential } from "./demo-password";
import { readIdentity } from "./data";
import {
  addAddress,
  applyForCooperative,
  authorizedDocument,
  getApprovedCooperative,
  getCooperativeTrust,
  myApplications,
  reviewCooperative,
  setAccountRole,
} from "./service";
import { accountEntryPath, accountReturnPath, contactValue } from "./model";
import { unseal } from "./files";

vi.mock("@/lib/solana/issuer-registry", () => ({
  syncCooperativeRegistry: vi
    .fn()
    .mockRejectedValue(new Error("Local test RPC offline")),
}));
const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => jar.set(k, v),
    delete: (k: string) => jar.delete(k),
  }),
  headers: async () => new Headers(),
}));
const otp = "706951",
  sids = new Map<string, string>();
let dataDir: string;
beforeEach(async () => {
  dataDir = await mkdtemp(join(tmpdir(), "tibeb-identity-"));
  for (const [k, v] of Object.entries({
    TIBEB_DATA_DIR: dataDir,
    UPSTASH_REDIS_REST_URL: "",
    UPSTASH_REDIS_REST_TOKEN: "",
    VERCEL: "",
    TWILIO_ACCOUNT_SID: "test-account",
    TWILIO_AUTH_TOKEN: "test-only",
    TWILIO_VERIFY_SERVICE_SID: "test-service",
    TIBEB_PRIVATE_DATA_KEY: randomBytes(32).toString("base64"),
    TIBEB_ADMIN_EMAIL: "admin@example.org",
    TIBEB_ADMIN_PHONE: "+251911000000",
  }))
    vi.stubEnv(k, v);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const body = init.body as URLSearchParams;
      expect(new URL(url).hostname).toBe("verify.twilio.com");
      if (url.endsWith("/Verifications")) {
        const to = body.get("To")!,
          sid = "VE" + randomBytes(16).toString("hex");
        expect(body.get("Channel")).toBe(to.includes("@") ? "email" : "sms");
        sids.set(sid, to);
        return Response.json({ sid, status: "pending" });
      }
      const sid = body.get("VerificationSid")!,
        to = sids.get(sid);
      if (!to) return new Response(null, { status: 404 });
      return Response.json({
        sid,
        to,
        status: body.get("Code") === otp ? "approved" : "pending",
      });
    }),
  );
});
afterEach(async () => {
  jar.clear();
  sids.clear();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  await rm(dataDir, { recursive: true, force: true });
});
function form(values: Record<string, string | File>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}
async function enterAs(contact: string) {
  await beginLogin(contact, "register", "Tibeb member");
  await finishCode(otp);
  if (await pendingChallenge()) await finishCode(otp);
  const u = await currentAccount();
  expect(u).toBeTruthy();
  return u!;
}
describe("private marketplace identity", () => {
  it("registers only after verification and keeps the same account on future visits", async () => {
    const email = "new-buyer@example.org";
    await beginLogin(email, "login");
    expect(await finishCode(otp)).toBe("unregistered");
    expect(await currentAccount()).toBeNull();
    expect(await pendingChallenge()).toBeNull();
    await beginLogin(email, "register", "  Saba  ");
    expect(Object.keys((await readIdentity()).users)).toHaveLength(0);
    await expect(finishCode("000000")).rejects.toThrow();
    expect(await finishCode(otp)).toBe("session");
    const created = await currentAccount();
    expect(created).toMatchObject({ role: "buyer", displayName: "Saba" });
    await endSession();
    await beginLogin(email, "login");
    expect(await finishCode(otp)).toBe("session");
    expect((await currentAccount())?.id).toBe(created?.id);
    await endSession();
    await beginLogin(email, "register", "Another name");
    await finishCode(otp);
    expect(await currentAccount()).toMatchObject({
      id: created?.id,
      displayName: "Saba",
    });
  });
  it("creates a separate password-bound demo admin without sending a code or changing existing buyers", async () => {
    const email = "wood@example.org";
    const buyer = await enterAs(email);
    await endSession();
    const identity = await createDemoCredential(email);
    vi.stubEnv("SOLANA_CLUSTER", "devnet");
    vi.stubEnv("TIBEB_DEMO_ADMIN_CREDENTIAL", identity.credential);
    vi.stubEnv("TWILIO_VERIFY_SERVICE_SID", "");
    const provider = vi.mocked(fetch);
    provider.mockClear();
    await signInDemoAdmin(email.toUpperCase(), identity.password);
    const admin = await currentAccount();
    expect(admin).toMatchObject({ role: "admin", demoAdmin: true });
    expect(admin?.id).not.toEqual(buyer.id);
    expect((await readIdentity()).users[buyer.id]?.role).toBe("buyer");
    expect(await pendingChallenge()).toBeNull();
    await expect(beginLink("0911 123 456")).rejects.toThrow();
    expect(provider).not.toHaveBeenCalled();
    await endSession();
    expect(await currentAccount()).toBeNull();
    await signInDemoAdmin(email, identity.password);
    expect((await currentAccount())?.id).toBe(admin?.id);
    vi.stubEnv("SOLANA_CLUSTER", "mainnet-beta");
    expect(await currentAccount()).toBeNull();
    await expect(signInDemoAdmin(email, identity.password)).rejects.toThrow(
      /closed/,
    );
    vi.stubEnv("SOLANA_CLUSTER", "devnet");
    vi.stubEnv(
      "TIBEB_DEMO_ADMIN_CREDENTIAL",
      (await createDemoCredential(email)).credential,
    );
    expect(await currentAccount()).toBeNull();
    await expect(signInDemoAdmin(email, identity.password)).rejects.toThrow(
      /Check/,
    );
    vi.stubEnv("TIBEB_DEMO_ADMIN_CREDENTIAL", "");
    await expect(signInDemoAdmin(email, identity.password)).rejects.toThrow(
      /closed/,
    );
  }, 30_000);

  it("closes an invalid demo login and rate-limits failed password attempts", async () => {
    vi.stubEnv("SOLANA_CLUSTER", "devnet");
    vi.stubEnv("TIBEB_DEMO_ADMIN_CREDENTIAL", "password");
    await expect(
      signInDemoAdmin("maker@example.org", "password"),
    ).rejects.toThrow(/closed/);
    const demo = await createDemoCredential("maker@example.org");
    vi.stubEnv("TIBEB_DEMO_ADMIN_CREDENTIAL", demo.credential);
    await expect(
      signInDemoAdmin("someone@example.org", demo.password),
    ).rejects.toThrow(/Check/);
    for (let i = 0; i < 7; i++)
      await expect(signInDemoAdmin(demo.email, "wrong")).rejects.toThrow(
        /Check/,
      );
    await expect(signInDemoAdmin(demo.email, demo.password)).rejects.toThrow(
      /ten minutes/,
    );
    expect(await currentAccount()).toBeNull();
    expect(Object.keys((await readIdentity()).users)).toHaveLength(0);
  }, 30_000);

  it("returns account visitors only to known pages inside Tibeb", () => {
    const id = "f03f6f37-9c4b-4911-8d3f-d76fc56cfda7";
    for (const path of [
      "/apply",
      "/admin",
      "/admin/community",
      "/admin/operations",
      "/coop/insights",
      "/coop/catalog/new",
      "/coop/catalog/" + id,
      "/coop/catalog/" + id + "/tags",
      "/orders/" + id + "/invoice",
    ]) {
      expect(accountReturnPath(path)).toBe(path);
      expect(accountEntryPath("register", path)).toBe(
        "/account/register?next=" + encodeURIComponent(path),
      );
    }
    for (const path of [
      "https://wrong.test",
      "//wrong.test",
      "/admin/../outside",
      "/account/login",
      "/shop/a?next=//wrong.test",
    ]) {
      expect(accountReturnPath(path)).toBeNull();
      expect(accountEntryPath("login", path)).toBe("/account/login");
    }
  });
  it("normalizes Ethiopian numbers and emails and verifies links before saving them", async () => {
    expect(contactValue("0911 123 456")).toBe("+251911123456");
    const u = await enterAs("Maker@EXAMPLE.org");
    expect(u.email).toBe("maker@example.org");
    await beginLink("0911 123 456");
    expect((await currentAccount())?.phone).toBeUndefined();
    await finishCode(otp);
    await updateProfile("Hana", "am");
    await addAddress(
      form({
        label: "Home",
        recipient: "Hana",
        line: "Craft road",
        city: "Addis Ababa",
        region: "Addis Ababa",
        country: "Ethiopia",
        phone: "0911 123 456",
      }),
    );
    expect((await currentAccount())?.addresses[0]?.recipient).toBe("Hana");
    await endSession();
    expect(await currentAccount()).toBeNull();
    expect((await enterAs("+251911123456")).id).toBe(u.id);
  });
  it("requires two channels for elevated access, rejects replays and caps attempts", async () => {
    await beginLogin("admin@example.org", "login");
    const firstCookie = jar.get("tibeb-code")!;
    await finishCode(otp);
    expect(await currentAccount()).toBeNull();
    expect((await pendingChallenge())?.channel).toBe("sms");
    await finishCode(otp);
    expect((await currentAccount())?.role).toBe("admin");
    jar.set("tibeb-code", firstCookie);
    await expect(finishCode(otp)).rejects.toThrow();
    await endSession();
    await beginLogin("user@example.org", "login");
    for (let i = 0; i < 5; i++)
      await expect(finishCode("000000")).rejects.toThrow();
    await expect(finishCode(otp)).rejects.toThrow();
    expect(await currentAccount()).toBeNull();
  });
  it("blocks sessions on promotion, encrypts applicant documents, records visits and removes trust on suspension", async () => {
    const owner = await enterAs("maker@example.org");
    await beginLink("0911 123 456");
    await finishCode(otp);
    const oldSession = jar.get("tibeb-account")!;
    const paper = new File(["%PDF-1.4\nprivate document"], "papers.pdf", {
      type: "application/pdf",
    });
    await applyForCooperative(
      form({
        name: "Maker Group",
        region: "Addis",
        taxNumber: "sample-tin",
        payoutBank: "Test bank",
        payoutAccount: "test-account",
        papers: paper,
        chairId: paper,
        consent: "on",
      }),
    );
    const app = (await myApplications(owner))[0]!;
    expect(app.secret).not.toContain("sample-tin");
    expect(() => unseal(app.secret, "other")).toThrow();
    await expect(
      reviewCooperative(
        form({ id: app.id, decision: "approve", papersChecked: "on" }),
      ),
    ).rejects.toThrow();
    await endSession();
    const outsider = await enterAs("other@example.org");
    expect(await authorizedDocument(app.papers, outsider)).toBeNull();
    await endSession();
    const admin = await enterAs("admin@example.org");
    expect(
      (await authorizedDocument(app.papers, admin))?.data.toString(),
    ).toContain("private document");
    await reviewCooperative(form({ id: app.id, decision: "review" }));
    await reviewCooperative(
      form({
        id: app.id,
        decision: "schedule",
        visitDate: new Date().toISOString().slice(0, 10),
      }),
    );
    await expect(
      reviewCooperative(
        form({
          id: app.id,
          decision: "visit",
          notes: "Incomplete",
          photo: paper,
        }),
      ),
    ).rejects.toThrow();
    const photo = new File([Uint8Array.of(255, 216, 255, 217)], "visit.jpg");
    await reviewCooperative(
      form({
        id: app.id,
        decision: "visit",
        notes: "Workshop visited.",
        makersSeen: "on",
        workplaceSeen: "on",
        recordsSeen: "on",
        photo,
      }),
    );
    await reviewCooperative(
      form({ id: app.id, decision: "approve", papersChecked: "on" }),
    );
    expect((await getApprovedCooperative(app.id))?.verifiedLevel).toBe(
      "field_verified",
    );
    expect(accountForSession(await readIdentity(), oldSession)).toBeNull();
    await endSession();
    await beginLogin("maker@example.org", "login");
    await finishCode(otp);
    expect(await currentAccount()).toBeNull();
    await finishCode(otp);
    expect((await currentAccount())?.cooperativeId).toBe(app.id);
    await expect(
      setAccountRole(form({ contact: "other@example.org", role: "admin" })),
    ).rejects.toThrow();
    const coopSession = jar.get("tibeb-account")!;
    jar.clear();
    await enterAs("admin@example.org");
    await reviewCooperative(
      form({
        id: app.id,
        decision: "suspend",
        notes: "Annual inspection failed.",
      }),
    );
    expect((await getCooperativeTrust(app.id))?.status).toBe("suspended");
    expect(await getApprovedCooperative(app.id)).toBeNull();
    expect(accountForSession(await readIdentity(), coopSession)).toBeNull();
  });
  it("requires review of matching paperwork and prevents two approved owners for the same tax number", async () => {
    const ids: string[] = [];
    for (const [email, phone, tin] of [
      ["first@example.org", "0911000001", "AB-123"],
      ["second@example.org", "0911000002", "ab123"],
    ] as const) {
      const actor = await enterAs(email);
      await beginLink(phone);
      await finishCode(otp);
      const doc = new File(["%PDF-1.4\npapers"], "papers.pdf", {
        type: "application/pdf",
      });
      await applyForCooperative(
        form({
          name: "Test group",
          region: "Addis",
          taxNumber: tin,
          payoutBank: "Bank",
          payoutAccount: "91239",
          papers: doc,
          chairId: doc,
          consent: "on",
        }),
      );
      ids.push((await myApplications(actor))[0]!.id);
      await endSession();
    }
    await enterAs("admin@example.org");
    for (const id of ids)
      await reviewCooperative(form({ id, decision: "review" }));
    await expect(
      reviewCooperative(
        form({ id: ids[0]!, decision: "approve", papersChecked: "on" }),
      ),
    ).rejects.toThrow("matching applications");
    await reviewCooperative(
      form({
        id: ids[0]!,
        decision: "approve",
        papersChecked: "on",
        duplicatesChecked: "on",
      }),
    );
    await expect(
      reviewCooperative(
        form({
          id: ids[1]!,
          decision: "approve",
          papersChecked: "on",
          duplicatesChecked: "on",
        }),
      ),
    ).rejects.toThrow("tax number");
  });
});
