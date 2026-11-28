import { MarketProfile } from "@/components/market-profile";
export default async function Maker({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <MarketProfile kind="maker" id={(await params).id} />;
}
