import QRCode from "qrcode";
import { addressSchema } from "@/lib/domain/schemas";
import { getServerEnv } from "@/lib/env";
import { api } from "@/lib/security/api";

export async function GET(
  request: Request,
  { params }: RouteContext<"/api/qr/[address]">,
) {
  return api(request, async () => {
    const address = addressSchema.parse((await params).address);
    const path = new URL(request.url).searchParams.get("source") === "tag" ? "/tag/" : "/p/";
    const url = new URL(path + address, getServerEnv().NEXT_PUBLIC_APP_URL);
    const svg = await QRCode.toString(url.href, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 4,
    });
    return new Response(svg, {
      headers: {
        "Content-Type": "image/svg+xml",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
