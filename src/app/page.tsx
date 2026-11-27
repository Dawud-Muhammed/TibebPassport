import { getT } from "@/lib/i18n/server";

export default async function Home() {
  const { t } = await getT();
  return <main><h1>{t("Know who made it.", "ማን እንደሠራው ይወቁ።")}</h1></main>;
}
