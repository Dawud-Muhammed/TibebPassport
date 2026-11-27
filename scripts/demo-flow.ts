import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import QRCode from "qrcode";
import { sampleItem } from "../seed/demo";
import { readServerEnv } from "../src/lib/env-schema";
import { hashStoryDocument } from "../src/lib/domain/canonical";
import { verifyVouch, vouchMessage } from "../src/lib/domain/vouch";
import { explorerTx } from "../src/lib/solana/explorer";
import { walletAddress } from "../src/lib/solana/keys";
import { readPassportOnChain } from "../src/lib/solana/passport";
import { purchaseAsDemoBuyer } from "../src/lib/solana/purchase";
import { getStore } from "../src/lib/store";
import { invokedDirectly, runCommand } from "./command";
import { seedSample } from "./seed";

export async function runDemoFlow() {
  const store = getStore();
  const id = sampleItem.id + "-rehearsal";
  const mint = await seedSample(id);
  const { assetAddress } = mint;
  const item = await store.get("items", id);
  const metadata = await store.get("stories", id);
  const chain = await readPassportOnChain(assetAddress);
  assert(
    item && metadata && chain,
    "The sample record must be available after registration.",
  );
  const issuer = await store.get("cooperatives", item.cooperativeId);
  assert(
    issuer?.status === "verified" && chain.updateAuthority === issuer.wallet,
  );
  const digest = hashStoryDocument(metadata);
  assert.equal(chain.attributes.story_sha256, digest);
  assert(
    verifyVouch(
      metadata.tibeb.vouch,
      vouchMessage(assetAddress, digest, item.makerId),
      issuer.wallet,
    ),
  );
  const url = new URL(
    "/p/" + assetAddress,
    readServerEnv(process.env).NEXT_PUBLIC_APP_URL,
  ).href;
  await mkdir(".data", { recursive: true });
  await writeFile(
    ".data/rehearsal-tag.svg",
    await QRCode.toString(url, { type: "svg" }),
  );
  console.log("Verified sample and generated .data/rehearsal-tag.svg", url);
  if (mint.transactionExplorer)
    console.log("Registration", mint.transactionExplorer);
  const buyer = walletAddress("buyer");
  if (chain.owner === buyer) {
    const receipt = (await store.list("receipts")).find(
      (row) => row.assetAddress === assetAddress && row.buyer === buyer,
    );
    assert(
      receipt,
      "Recover the existing purchase confirmation before retrying.",
    );
    console.log("Existing purchase", explorerTx(receipt.signature));
    return;
  }
  assert.equal(chain.owner, issuer.wallet);
  const sale = await purchaseAsDemoBuyer(item);
  assert.equal((await readPassportOnChain(assetAddress))?.owner, buyer);
  await store.create("receipts", sale.signature, {
    signature: sale.signature,
    assetAddress,
    itemId: id,
    buyer,
    cooperativeWallet: sale.cooperativeWallet,
    treasuryWallet: sale.treasuryWallet,
    priceEtb: sale.priceEtb,
    priceLamports: sale.priceLamports,
    commissionLamports: sale.commissionLamports,
    soldAt: new Date().toISOString(),
  });
  console.log(
    "Confirmed purchase and buyer ownership",
    explorerTx(sale.signature),
  );
}

if (invokedDirectly(import.meta.url)) runCommand(runDemoFlow);
