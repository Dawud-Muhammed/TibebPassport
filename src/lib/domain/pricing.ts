/** Exact ratio for a finite positive decimal, including scientific notation. */
function fraction(value: number): [bigint, bigint] {
  if (!Number.isFinite(value) || value <= 0)
    throw new RangeError("Expected a positive price or rate.");
  const [coefficient, exponent = "0"] = String(value).split("e");
  const [whole, decimals = ""] = coefficient!.split(".");
  const units = BigInt(whole + decimals);
  const scale = decimals.length - Number(exponent);
  return scale >= 0
    ? [units, 10n ** BigInt(scale)]
    : [units * 10n ** BigInt(-scale), 1n];
}

/** Convert to the nearest lamport (half up) and round commission down to whole lamports. */
export function priceBreakdown(
  priceEtb: number,
  etbPerSol: number,
  commissionBps: number,
) {
  if (
    !Number.isInteger(commissionBps) ||
    commissionBps < 0 ||
    commissionBps > 10000
  ) {
    throw new RangeError(
      "Commission must be between 0 and 10,000 basis points.",
    );
  }
  const [amount, amountScale] = fraction(priceEtb);
  const [rate, rateScale] = fraction(etbPerSol);
  const numerator = amount * rateScale * 1_000_000_000n;
  const denominator = amountScale * rate;
  const total = (2n * numerator + denominator) / (2n * denominator);
  if (total < 1n || total > BigInt(Number.MAX_SAFE_INTEGER))
    throw new RangeError("Price is outside the supported lamport range.");
  const commission = (total * BigInt(commissionBps)) / 10_000n;
  return {
    priceEtb,
    priceLamports: Number(total),
    commissionLamports: Number(commission),
    cooperativeLamports: Number(total - commission),
  };
}
