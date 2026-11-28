import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, expect, it, vi } from "vitest";
import { z } from "zod";
import sharp from "sharp";
import bs58 from "bs58";
import { createUmi } from "@metaplex-foundation/umi-bundle-defaults";
import {
  keypairIdentity,
  lamports,
  type PublicKey,
  type Umi,
} from "@metaplex-foundation/umi";
import { Key, MPL_CORE_PROGRAM_ID } from "@metaplex-foundation/mpl-core";
import type * as Core from "@metaplex-foundation/mpl-core";
import { getUmi } from "@/lib/solana/umi";
import {
  beginLogin,
  beginLink,
  currentAccount,
  finishCode,
  pendingChallenge,
} from "@/lib/identity/session";
import {
  applyForCooperative,
  myApplications,
  reviewCooperative,
} from "@/lib/identity/service";
import { managedProducts } from "@/lib/marketplace/products";
import { POST as submit, PATCH as reviewCraft } from "@/app/api/catalog/route";
import { GET as metadata } from "@/app/api/metadata/[id]/route";
import { GET as publicPassport } from "@/app/api/passport/[address]/route";
import { GET as walletHoldings } from "@/app/api/me/route";
import { POST as cartQuote } from "@/app/api/commerce/cart/route";
import { POST as checkout } from "@/app/api/commerce/checkout/route";
import { POST as orderAction } from "@/app/api/commerce/action/route";
import { POST as webhook } from "@/app/api/commerce/webhook/route";
import { readCommerce, buyerPassports } from "@/lib/commerce/inventory";

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (k: string) => (jar.has(k) ? { value: jar.get(k) } : undefined),
    set: (k: string, v: string) => jar.set(k, v),
    delete: (k: string) => jar.delete(k),
  }),
  headers: async () => new Headers(),
}));
vi.mock("@/lib/solana/umi", () => ({ getUmi: vi.fn() }));
type KeyRef = { publicKey: string };
type Attribute = { key: string; value: string };
type ChainAsset = {
  owner: string;
  uri: string;
  name: string;
  updateAuthority: { type: "Collection" | "Address"; address: string };
  attributes: {
    authority: { type: "UpdateAuthority" };
    attributeList: Attribute[];
  };
};
const chain = vi.hoisted(() => ({
  assets: new Map<string, ChainAsset>(),
  collections: new Map<
    string,
    { publicKey: string; updateAuthority: string }
  >(),
  transfers: 0,
}));
// Simulate only the Core SDK's account I/O and transaction submission. The app
// still derives signers, signs the maker story, checks its digest and moves custody.
vi.mock("@metaplex-foundation/mpl-core", async (original) => {
  function confirmed(write: () => void) {
    return {
      sendAndConfirm: async () => {
        write();
        return { signature: randomBytes(64), result: { value: { err: null } } };
      },
    };
  }
  return {
    ...(await original<typeof Core>()),
    createCollection: (
      _u: Umi,
      input: { collection: KeyRef; updateAuthority: string },
    ) =>
      confirmed(() => {
        chain.collections.set(input.collection.publicKey, {
          publicKey: input.collection.publicKey,
          updateAuthority: input.updateAuthority,
        });
      }),
    create: (
      _u: Umi,
      input: {
        asset: KeyRef;
        owner: string;
        collection?: KeyRef;
        updateAuthority?: string;
        uri: string;
        name: string;
        plugins: [{ attributeList: Attribute[] }];
      },
    ) =>
      confirmed(() => {
        const updateAuthority: ChainAsset["updateAuthority"] = input.collection
          ? { type: "Collection", address: input.collection.publicKey }
          : { type: "Address", address: input.updateAuthority! };
        expect(chain.assets.has(input.asset.publicKey)).toBe(false);
        chain.assets.set(input.asset.publicKey, {
          owner: input.owner,
          uri: input.uri,
          name: input.name,
          updateAuthority,
          attributes: {
            authority: { type: "UpdateAuthority" },
            attributeList: input.plugins[0].attributeList,
          },
        });
      }),
    transferV1: (
      _u: Umi,
      input: {
        asset: string;
        collection: string;
        authority: KeyRef;
        newOwner: string;
      },
    ) =>
      confirmed(() => {
        const asset = chain.assets.get(input.asset)!;
        expect(asset.owner).toBe(input.authority.publicKey);
        expect(asset.updateAuthority.address).toBe(input.collection);
        asset.owner = input.newOwner;
        chain.transfers++;
      }),
    deserializeAssetV1: (raw: KeyRef) => chain.assets.get(raw.publicKey),
    deserializeCollectionV1: (raw: KeyRef) =>
      chain.collections.get(raw.publicKey),
    fetchAssetsByOwner: async (_u: Umi, owner: string) =>
      [...chain.assets]
        .filter(([, a]) => a.owner === owner)
        .map(([publicKey]) => ({ publicKey })),
  };
});
const otp = "701432";
async function login(email: string) {
  jar.clear();
  await beginLogin(email, "register", "Tibeb member");
  await finishCode(otp);
  if (await pendingChallenge()) await finishCode(otp);
  const user = await currentAccount();
  expect(user).toBeTruthy();
  return user!;
}
function fields(data: Record<string, string | File>) {
  const form = new FormData();
  for (const [key, val] of Object.entries(data)) form.set(key, val);
  return form;
}
const origin = () => process.env.NEXT_PUBLIC_APP_URL!;
function request(path: string, body: unknown, method = "POST") {
  return new Request(origin() + path, {
    method,
    headers: { "content-type": "application/json", origin: origin() },
    body: JSON.stringify(body),
  });
}
async function ok(response: Response) {
  const body: unknown = await response.json();
  expect(response.ok, JSON.stringify(body)).toBe(true);
  return body;
}
async function photo(color: string) {
  const bytes = await sharp({
    create: { width: 36, height: 36, channels: 3, background: color },
  })
    .webp()
    .toBuffer();
  return { data: bytes.toString("base64"), contentType: "image/webp" };
}
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url!, origin()),
      id = path.pathname.match(/^\/api\/metadata\/([\w-]+)$/)?.[1];
    if (!id) {
      res.writeHead(404).end();
      return;
    }
    const response = await metadata(new Request(path), {
      params: Promise.resolve({ id }),
    });
    res.writeHead(response.status, { "content-type": "application/json" });
    res.end(await response.text());
  } catch {
    res.writeHead(500).end();
  }
});
let directory: string;
afterEach(async () => {
  if (server.listening)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  jar.clear();
  chain.assets.clear();
  chain.collections.clear();
  chain.transfers = 0;
  if (directory) await rm(directory, { recursive: true, force: true });
});

it("carries one reviewed scarf from a cooperative application to a verified birr order and the buyer's confirmed passport", async () => {
  directory = await mkdtemp(join(tmpdir(), "tibeb-market-journey-"));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const listening = server.address();
  if (!listening || typeof listening === "string")
    throw Error("Missing test port");
  const localSolana = "http://127.0.0.1:1",
    master = createUmi(localSolana).eddsa.generateKeypair(),
    hookKey = randomBytes(24).toString("hex");
  for (const [k, v] of Object.entries({
    TIBEB_DATA_DIR: directory,
    UPSTASH_REDIS_REST_URL: "",
    UPSTASH_REDIS_REST_TOKEN: "",
    VERCEL: "",
    NEXT_PUBLIC_APP_URL: "http://127.0.0.1:" + listening.port,
    SOLANA_CLUSTER: "devnet",
    COOP_SECRET_KEY: bs58.encode(master.secretKey),
    TIBEB_COMMISSION_BPS: "500",
    TIBEB_ADMIN_EMAIL: "reviewer@example.org",
    TIBEB_ADMIN_PHONE: "+251911000001",
    TWILIO_ACCOUNT_SID: "local-test",
    TWILIO_AUTH_TOKEN: "local-test",
    TWILIO_VERIFY_SERVICE_SID: "local-test",
    TIBEB_PRIVATE_DATA_KEY: randomBytes(32).toString("base64"),
    PASSPORT_CUSTODY_SECRET: randomBytes(32).toString("hex"),
    CHAPA_SECRET_KEY: "CHASECK_TEST-" + "journey",
    CHAPA_WEBHOOK_SECRET: hookKey,
  }))
    vi.stubEnv(k, v);

  vi.mocked(getUmi).mockImplementation(async (role) => {
    const umi = createUmi(localSolana);
    if (role) umi.use(keypairIdentity(master));
    vi.spyOn(umi.rpc, "getAccount").mockImplementation(
      async (publicKey: PublicKey) => {
        const kind = chain.assets.has(publicKey)
          ? Key.AssetV1
          : chain.collections.has(publicKey)
            ? Key.CollectionV1
            : null;
        return kind === null
          ? { exists: false, publicKey }
          : {
              exists: true,
              publicKey,
              data: Uint8Array.of(kind),
              owner: MPL_CORE_PROGRAM_ID,
              executable: false,
              lamports: lamports(100),
            };
      },
    );
    return umi;
  });
  const contacts = new Map<string, string>();
  let verifiedCharge = false,
    reference = "",
    verificationCalls = 0;
  const subaccount = randomUUID();
  const hosted = "https://checkout.chapa.co/checkout/payment/local-rehearsal";
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      const target = new URL(url);
      if (target.hostname === "verify.twilio.com") {
        const data = init.body as URLSearchParams;
        if (target.pathname.endsWith("/Verifications")) {
          const sid = "VE" + randomBytes(16).toString("hex");
          contacts.set(sid, data.get("To")!);
          return Response.json({ sid, status: "pending" });
        }
        const sid = data.get("VerificationSid")!;
        return Response.json({
          sid,
          to: contacts.get(sid),
          status: data.get("Code") === otp ? "approved" : "pending",
        });
      }
      if (target.origin !== "https://api.chapa.co")
        throw Error("Unexpected external request");
      if (target.pathname === "/v1/transaction/initialize") {
        const payment = z
          .object({
            amount: z.string(),
            currency: z.string(),
            tx_ref: z.string(),
            subaccounts: z.unknown(),
          })
          .parse(JSON.parse(String(init.body)));
        expect(payment).toMatchObject({
          amount: "200.00",
          currency: "ETB",
          subaccounts: { id: subaccount, split_type: "flat", split_value: 10 },
        });
        reference = payment.tx_ref;
        return Response.json({
          status: "success",
          data: { checkout_url: hosted },
        });
      }
      expect(target.pathname).toBe("/v1/transaction/verify/" + reference);
      verificationCalls++;
      return Response.json({
        status: "success",
        data: {
          amount: 200,
          currency: "ETB",
          mode: "test",
          tx_ref: reference,
          status: verifiedCharge ? "success" : "pending",
          reference: verifiedCharge ? "local-receipt" : null,
        },
      });
    }),
  );
  const seller = await login("maker@example.org");
  await beginLink("0911234567");
  await finishCode(otp);
  const paper = new File(["%PDF-1.4\nTest cooperative papers"], "proof.pdf", {
    type: "application/pdf",
  });
  await applyForCooperative(
    fields({
      name: "Test Weavers",
      region: "Addis Ababa",
      taxNumber: "test-registration",
      payoutBank: "Test bank",
      payoutAccount: "test-account",
      papers: paper,
      chairId: paper,
      consent: "on",
    }),
  );
  const coop = (await myApplications(seller))[0]!.id;
  vi.stubEnv("CHAPA_SUBACCOUNTS_JSON", JSON.stringify({ [coop]: subaccount }));
  vi.stubEnv(
    "TIBEB_PICKUP_POINTS_JSON",
    JSON.stringify({ [coop]: "Test workshop entrance" }),
  );
  await login("reviewer@example.org");
  await reviewCooperative(fields({ id: coop, decision: "review" }));
  await reviewCooperative(
    fields({ id: coop, decision: "approve", papersChecked: "on" }),
  );
  expect(chain.assets.size).toBe(1);
  const owner = await login("maker@example.org");
  expect(owner.role).toBe("cooperative_owner");
  const sku = randomUUID();
  await ok(
    await submit(
      request("/api/catalog", {
        id: sku,
        version: 0,
        submit: true,
        title: "Local handwoven scarf",
        category: "textile",
        materials: "Cotton",
        size: "160 cm",
        weightGrams: 180,
        priceEtb: 200,
        care: "Wash by hand",
        stock: 1,
        hoursToMake: 5,
        makerFirstName: "Liya",
        makerRegion: "Addis Ababa",
        makerStory: "I wove this cotton scarf.",
        practiceYears: 7,
        skills: "Hand weaving",
        consent: true,
        photo: await photo("red"),
        evidence: await photo("blue"),
      }),
    ),
  );
  const currentProduct = async () =>
    (await managedProducts(owner)).find((p) => p.id === sku)!;
  async function craftAction(action: string) {
    return ok(
      await reviewCraft(
        request(
          "/api/catalog",
          {
            id: sku,
            action,
            version: (await currentProduct()).version,
            note: "",
          },
          "PATCH",
        ),
      ),
    );
  }
  await login("reviewer@example.org");
  await craftAction("review");
  await craftAction("approve");
  await login("maker@example.org");
  await craftAction("list");
  const unit = (await currentProduct()).units[0]!;
  const passport = async () =>
    ok(
      await publicPassport(
        new Request(origin() + "/api/passport/" + unit.assetAddress),
        { params: Promise.resolve({ address: unit.assetAddress }) },
      ),
    );
  expect(await passport()).toMatchObject({
    verdict: "verified",
    owner: chain.assets.get(unit.assetAddress)!.owner,
  });
  const buyer = await login("buyer@example.org"),
    cart = [{ itemId: sku, quantity: 1 }];
  expect(
    await ok(await cartQuote(request("/api/commerce/cart", cart))),
  ).toMatchObject({
    lines: [
      {
        title: "Local handwoven scarf",
        priceMinor: 20000,
        available: 1,
        ready: true,
      },
    ],
  });
  const checkoutBody = {
    cart,
    expectedTotal: 20000,
    requestId: randomUUID(),
    delivery: {
      method: "pickup",
      recipient: "Test Buyer",
      email: "buyer@example.org",
      phone: "0911222333",
      address: "",
      notes: "",
      gift: "",
    },
  };
  const orderId = z
    .object({ orders: z.array(z.uuid()).length(1) })
    .parse(
      await ok(await checkout(request("/api/commerce/checkout", checkoutBody))),
    ).orders[0]!;
  async function orderStep(action: string, value = "") {
    return ok(
      await orderAction(
        request("/api/commerce/action", { orderId, action, value }),
      ),
    );
  }
  expect(await orderStep("pay")).toEqual({ url: hosted });
  const notice = JSON.stringify({ tx_ref: reference, status: "success" }),
    signature = createHmac("sha256", hookKey).update(notice).digest("hex");
  const receive = () =>
    webhook(
      new Request(origin() + "/api/commerce/webhook", {
        method: "POST",
        headers: { "x-chapa-signature": signature },
        body: notice,
      }),
    );
  expect((await receive()).status).toBe(200);
  expect((await readCommerce()).orders[0]?.payment).toBe("pending");
  verifiedCharge = true;
  expect((await receive()).status).toBe(200);
  expect((await receive()).status).toBe(200);
  expect(verificationCalls).toBeGreaterThanOrEqual(2);
  expect((await readCommerce()).ledger).toMatchObject([
    {
      kind: "charge",
      grossMinor: 20000,
      commissionMinor: 1000,
      cooperativeGrossMinor: 19000,
    },
  ]);
  expect(await buyerPassports(buyer.id)).toEqual([]);
  await login("maker@example.org");
  await orderStep("accept");
  await orderStep("pack");
  await orderStep("ship", "Workshop counter 3");
  await login("buyer@example.org");
  await orderStep("confirm");
  const order = (await readCommerce()).orders[0]!,
    custody = order.transfers[unit.id]!;
  expect(order.timeline.map((e) => e.step)).toEqual([
    "placed",
    "paid",
    "accepted",
    "packed",
    "shipped",
    "delivered",
  ]);
  expect(chain.transfers).toBe(1);
  expect(await passport()).toMatchObject({
    owner: custody,
    verdict: "verified",
  });
  expect(await buyerPassports(buyer.id)).toMatchObject([
    { orderId, unitId: unit.id, assetAddress: unit.assetAddress },
  ]);
  expect(
    await ok(
      await walletHoldings(new Request(origin() + "/api/me?wallet=" + custody)),
    ),
  ).toMatchObject({
    source: "chain",
    passports: [
      { address: unit.assetAddress, ownerConfirmed: true, verdict: "verified" },
    ],
  });
}, 30000);
