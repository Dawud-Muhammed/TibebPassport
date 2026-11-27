import { sampleCooperative, sampleItem, sampleMaker } from "../seed/demo";
import { getStore } from "../src/lib/store";
import { walletAddress } from "../src/lib/solana/keys";
import { registerPassport } from "../src/lib/solana/passport";
import { invokedDirectly, runCommand } from "./command";

export async function seedSample(id = sampleItem.id) {
  const store = getStore();
  const cooperative = sampleCooperative(walletAddress("coop"));
  const existing = await store.get("cooperatives", cooperative.id);
  if (existing && existing.wallet !== cooperative.wallet)
    throw new Error("The registry wallet differs from this signing key.");
  await store.create("cooperatives", cooperative.id, cooperative);
  const result = await registerPassport({
    item: { ...sampleItem, id, listed: true },
    maker: sampleMaker,
    cooperative: existing ?? cooperative,
  });
  return result;
}

if (invokedDirectly(import.meta.url)) {
  runCommand(async () => {
    const result = await seedSample();
    console.log("Sample passport", result.assetExplorer);
    if (result.transactionExplorer)
      console.log("Registration", result.transactionExplorer);
  });
}
