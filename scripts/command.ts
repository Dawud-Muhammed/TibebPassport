import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function invokedDirectly(moduleURL: string) {
  return (
    Boolean(process.argv[1]) &&
    pathToFileURL(resolve(process.argv[1]!)).href === moduleURL
  );
}

export function runCommand(command: () => Promise<void>) {
  void command().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "";
    if (/insufficient|debit|balance|lamports|no prior credit|pay transaction fees/i.test(message)) {
      console.error(
        "The Devnet wallet needs test SOL. Run pnpm fund and retry.",
      );
    } else if (/key|secret|cluster|genesis|environment/i.test(message)) {
      console.error(
        "Check SOLANA_CLUSTER=devnet, then run pnpm keys and pnpm fund.",
      );
    } else {
      console.error(
        "The Devnet operation did not finish. Check the RPC, funded wallets, and record store before retrying.",
      );
    }
    process.exitCode = 1;
  });
}
