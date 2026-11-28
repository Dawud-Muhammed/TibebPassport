import { addressSchema } from "@/lib/domain/schemas";
import { verifyPassport } from "@/lib/solana/verify";
export async function GET(
  request: Request,
  { params }: { params: Promise<{ address: string }> },
) {
  const { address } = await params;
  if (!addressSchema.safeParse(address).success)
    return new Response(null, { status: 400 });
  const verdict = await verifyPassport(address)
    .then((r) => r.verdict)
    .catch(() => "unavailable");
  const am = new URL(request.url).searchParams.get("lang") === "am";
  const [label, color] =
    verdict === "verified"
      ? [am ? "የተረጋገጠ" : "Verified", "#275a43"]
      : verdict === "unverified"
        ? [am ? "ያልተረጋገጠ" : "Unverified", "#943426"]
        : [am ? "አልተገኘም" : "Unavailable", "#5c513b"];
  const network = am ? "የሙከራ መዝገብ" : "Practice record";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="232" height="40" viewBox="0 0 232 40" role="img"><title>Tibeb Passport · ${network} · ${label}</title><rect width="232" height="40" rx="4" fill="${color}"/><g fill="#fffaf0" font-family="system-ui,sans-serif" font-weight="700"><text x="12" y="17" font-size="13">Tibeb Passport</text><text x="12" y="32" font-size="11">${network}</text><text x="130" y="25" font-size="13">${label}</text></g></svg>`;
  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "no-store",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "cross-origin",
    },
  });
}
