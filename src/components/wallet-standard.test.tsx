// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import bs58 from "bs58";
import WalletList from "./wallet-standard";
import type { WalletSession } from "./wallet-chooser";

const registry = vi.hoisted(() => ({ adapters: [] as unknown[] }));
vi.mock("@solana/wallet-standard-wallet-adapter-react", () => ({
  useStandardWalletAdapters: () => registry.adapters,
}));
afterEach(cleanup);

function sampleAdapter(
  chain: string,
  signTransaction: (input: {
    transaction: Uint8Array;
    chain: string;
  }) => Promise<{ signedTransaction: Uint8Array }[]>,
) {
  const address = "1".repeat(32);
  registry.adapters = [
    {
      name: "Test wallet",
      standard: true,
      connect: vi.fn().mockResolvedValue(undefined),
      publicKey: { toBase58: () => address },
      wallet: {
        chains: [chain],
        accounts: [
          { address, chains: [chain], features: ["solana:signTransaction"] },
        ],
        features: { "solana:signTransaction": { signTransaction } },
      },
    },
  ];
}

it("requests a signature for Devnet, preserving the cooperative signature and message", async () => {
  // Minimal serialized two-signer legacy transaction. Only the buyer's blank signature is replaced.
  const wire = Uint8Array.from([
    2,
    ...new Uint8Array(64),
    ...new Uint8Array(64).fill(5),
    2,
    0,
    0,
    2,
    ...new Uint8Array(32),
    ...new Uint8Array(32).fill(1),
    ...new Uint8Array(32),
    0,
  ]);
  const sign = vi.fn(
    async ({ transaction }: { transaction: Uint8Array; chain: string }) => {
      const signed = Uint8Array.from(transaction);
      signed.fill(7, 1, 65);
      return [{ signedTransaction: signed }];
    },
  );
  sampleAdapter("solana:devnet", sign);
  const onSession = vi.fn<(session: WalletSession) => void>();
  render(
    <WalletList
      locale="en"
      onConnect={() => undefined}
      onSession={onSession}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Test wallet" }));
  await waitFor(() => expect(onSession).toHaveBeenCalledTimes(1));
  const result = await onSession.mock.calls[0]![0].sign(
    btoa(String.fromCharCode(...wire)),
  );
  expect(sign.mock.calls[0]![0].chain).toBe("solana:devnet");
  expect(result.signature).toBe(bs58.encode(new Uint8Array(64).fill(7)));
  expect(
    Uint8Array.from(atob(result.transaction!), (char) =>
      char.charCodeAt(0),
    ).slice(65),
  ).toEqual(wire.slice(65));
  sign.mockImplementationOnce(async ({ transaction }) => {
    transaction.fill(7, 1, 65);
    transaction[65] = 0;
    return [{ signedTransaction: Uint8Array.from(transaction) }];
  });
  await expect(
    onSession.mock.calls[0]![0].sign(btoa(String.fromCharCode(...wire))),
  ).rejects.toThrow("PAYMENT_MISMATCH");
});

it("asks a mainnet-only wallet to switch networks before offering it for checkout", async () => {
  const sign = vi.fn();
  sampleAdapter("solana:mainnet", sign);
  const onConnect = vi.fn();
  render(<WalletList locale="en" onConnect={onConnect} />);
  fireEvent.click(screen.getByRole("button", { name: "Test wallet" }));
  expect((await screen.findByRole("alert")).textContent).toContain(
    "Solana Devnet",
  );
  expect(onConnect).not.toHaveBeenCalled();
  expect(sign).not.toHaveBeenCalled();
});
