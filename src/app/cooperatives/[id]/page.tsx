import { MarketProfile } from "@/components/market-profile";
export default async function Cooperative({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <MarketProfile kind="cooperative" id={(await params).id} />;
}
