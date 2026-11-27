import { sampleCooperative, sampleItem, sampleMaker } from "../seed/demo";
import { walletAddress } from "../src/lib/solana/keys";
import { registerPassport } from "../src/lib/solana/passport";
import { verifyPassport } from "../src/lib/solana/verify";
import { getStore } from "../src/lib/store";
import { invokedDirectly, runCommand } from "./command";

export const forgedItemId = sampleItem.id + "-lookalike";

export async function seedForged() {
  const wallet = walletAddress("forger");
  const registered = (await getStore().list("cooperatives")).some(
    (coop) => coop.wallet === wallet && coop.status === "verified",
  );
  if (registered || wallet === walletAddress("coop"))
    throw new Error("Choose a distinct unregistered forger wallet.");
  const cooperative = {
    ...sampleCooperative(wallet),
    id: "lookalike-weavers",
    status: "pending" as const,
  };
  const mint = await registerPassport({
    role: "forger",
    cooperative,
    maker: sampleMaker,
    item: {
      ...sampleItem,
      id: forgedItemId,
      cooperativeId: cooperative.id,
      listed: false,
    },
  });
  const report = await verifyPassport(mint.assetAddress);
  const issuer = report.checks.find((check) => check.id === "issuer_verified");
  if (report.verdict !== "unverified" || issuer?.status !== "fail")
    throw new Error("The lookalike issuer check did not fail.");
  return mint;
}
if (invokedDirectly(import.meta.url))
  runCommand(async () => {
    const mint = await seedForged();
    console.log("Unverified lookalike", mint.assetExplorer);
    if (mint.transactionExplorer)
      console.log("Registration", mint.transactionExplorer);
  });
