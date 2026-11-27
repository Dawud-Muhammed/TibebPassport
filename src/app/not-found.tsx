import { TibebBand } from "@/components/tibeb-band";
import { LinkButton } from "@/components/ui";
import { getT } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getT();
  return (
    <main className="stack">
      <TibebBand seed="404" size="hairline" />
      <p className="mono">404</p>
      <h1>{t("This page couldn’t be found.", "ይህ ገጽ ሊገኝ አልቻለም።")}</h1>
      <p>
        {t(
          "Scan the tag again or enter the passport address printed beneath its code.",
          "መለያውን እንደገና ይቃኙ ወይም ከኮዱ ስር የታተመውን የፓስፖርት አድራሻ ያስገቡ።",
        )}
      </p>
      <div className="actions">
        <LinkButton href="/scan">{t("Scan a tag", "መለያ ቃኝ")}</LinkButton>
        <LinkButton href="/" variant="quiet">
          {t("Return home", "ወደ መነሻ ተመለስ")}
        </LinkButton>
      </div>
    </main>
  );
}
