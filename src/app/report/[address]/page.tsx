import { notFound } from "next/navigation";
import { getT } from "@/lib/i18n/server";
import { addressSchema } from "@/lib/domain/schemas";
import { community } from "@/lib/community/state";
import { submitReport } from "@/lib/community/actions";
import { currentMarketplaceUser } from "@/lib/marketplace/auth";
import "@/app/shop/gallery.css";
export default async function Report({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  if (!addressSchema.safeParse(address).success) notFound();
  const { t } = await getT();
  const user = await currentMarketplaceUser();
  const existing = user
    ? (await community()).reports
        .filter((r) => r.address === address && r.user === user.id)
        .at(-1)
    : undefined;
  return (
    <main className="community-page">
      <h1>{t("Report this passport", "ስለዚህ ፓስፖርት ያሳውቁ")}</h1>
      <a className="tp-button tp-secondary" href={"/p/" + address}>
        {t("Open passport", "ፓስፖርቱን ክፈት")}
      </a>
      {existing && (
        <p role="status">
          {existing.closed
            ? t("Your report was reviewed.", "ሪፖርትዎ ተገምግሟል።")
            : t(
                "We received your report. You can update it below.",
                "ሪፖርትዎን ተቀብለናል። ከታች ማዘመን ይችላሉ።",
              )}{" "}
          {existing.resolution}
        </p>
      )}
      {user ? (
        <form action={submitReport} className="community-form">
          <input name="address" value={address} type="hidden" />
          <label>
            {t("Reason", "ምክንያት")}
            <select
              name="reason"
              defaultValue={existing?.reason ?? "incorrect"}
            >
              <option value="incorrect">
                {t("Incorrect information", "የተሳሳተ መረጃ")}
              </option>
              <option value="consent">
                {t("Remove my story or photo", "ታሪኬን ወይም ፎቶዬን አስወግዱ")}
              </option>
              <option value="inappropriate">
                {t("Inappropriate content", "ተገቢ ያልሆነ ይዘት")}
              </option>
              <option value="other">{t("Other", "ሌላ")}</option>
            </select>
          </label>
          <label>
            {t("What should we check?", "ምን እናጣራ?")}
            <textarea
              required
              name="message"
              maxLength={1000}
              defaultValue={existing?.closed ? "" : existing?.text}
            />
          </label>
          <button className="tp-button tp-primary">
            {t("Send report", "ሪፖርት ላክ")}
          </button>
        </form>
      ) : (
        <a className="tp-button tp-primary" href={"/account?next=/report/" + address}>
          {t("Sign in to send a report", "ሪፖርት ለመላክ ይግቡ")}
        </a>
      )}
    </main>
  );
}
