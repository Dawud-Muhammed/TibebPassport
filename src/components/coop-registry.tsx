import { getCooperativeTrust } from "@/lib/identity/service";
import { cooperativeRegistryStatus } from "@/lib/solana/issuer-registry";
import { explorerAddress } from "@/lib/solana/explorer";
import { translator, type Locale } from "@/lib/i18n";
import { RegistryAction } from "./coop-registry-action";
export async function RegistryStatus({
  id,
  locale,
}: {
  id: string;
  locale: Locale;
}) {
  const trust = await getCooperativeTrust(id);
  if (!trust?.reviewedAt && trust?.status !== "suspended") return null;
  const { t } = translator(locale),
    proof = await cooperativeRegistryStatus(id).catch(() => null);
  return (
    <section>
      <h3>{t("Public cooperative record", "የማኅበሩ ይፋዊ መዝገብ")}</h3>
      {proof?.synced ? (
        <a href={explorerAddress(proof.address)}>
          {t("View the confirmed decision", "የተረጋገጠውን ውሳኔ ይመልከቱ")}
        </a>
      ) : (
        <>
          <p>
            {t(
              "The current decision still needs public confirmation.",
              "የአሁኑ ውሳኔ ይፋዊ ማረጋገጫ ይጠብቃል።",
            )}
          </p>
          <RegistryAction id={id} locale={locale} />
        </>
      )}
    </section>
  );
}
