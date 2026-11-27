export function explorerTx(signature: string) {
  return `https://explorer.solana.com/tx/${encodeURIComponent(signature)}?cluster=devnet`;
}
export function explorerAddress(address: string) {
  return `https://explorer.solana.com/address/${encodeURIComponent(address)}?cluster=devnet`;
}
export function coreExplorer(address: string) {
  return `https://core.metaplex.com/explorer/${encodeURIComponent(address)}?env=devnet`;
}
