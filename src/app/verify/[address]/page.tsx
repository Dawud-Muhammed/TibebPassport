import { notFound } from "next/navigation";
import { addressSchema } from "@/lib/domain/schemas";
import { getPublicEnv } from "@/lib/env-public";
import { getT } from "@/lib/i18n/server";
import { DocumentImage } from "@/components/document-image";
import "@/app/shop/gallery.css";
export default async function VerifyBadge({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  if (!addressSchema.safeParse(address).success) notFound();
  const { locale, t } = await getT();
  const base = getPublicEnv().NEXT_PUBLIC_APP_URL;
  const passport = base + "/p/" + address,
    badge = "/api/badge/" + address + (locale === "am" ? "?lang=am" : "");
  const snippet =
    '<a href="' +
    passport +
    '"><img src="' +
    base +
    badge +
    '" width="232" height="40" alt="Tibeb Passport"/></a>';
  return (
    <main className="community-page">
      <h1>{t("Share the verification badge", "የማረጋገጫ ምልክት ያጋሩ")}</h1>
      <DocumentImage
        src={badge}
        width={232}
        height={40}
        alt={t("Current passport check", "የአሁኑ የፓስፖርት ምርመራ")}
      />
      <p>
        {t(
          "Paste this code on your website. Visitors can click the badge to read the full check.",
          "ይህን ኮድ በድር ገጽዎ ይለጥፉ። ጎብኚዎች ሙሉውን ምርመራ ለማንበብ ምልክቱን መጫን ይችላሉ።",
        )}
      </p>
      <div className="community-form">
        <label>
          {t("Embed code", "የማካተቻ ኮድ")}
          <textarea readOnly value={snippet} />
        </label>
      </div>
      <a className="tp-button tp-secondary" href={passport}>
        {t("Open passport", "ፓስፖርቱን ክፈት")}
      </a>
    </main>
  );
}
