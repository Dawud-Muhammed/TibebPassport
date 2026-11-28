export const claimMessage = (
  orderId: string,
  unitId: string,
  destination: string,
) =>
  [
    "Claim my Tibeb practice passport",
    "Order " + orderId,
    "Craft " + unitId,
    "Send to " + destination,
    "Network: Solana Devnet",
  ].join("\n");
