import { redirect } from "next/navigation";
import { demoAdminConfig } from "@/lib/identity/demo-config";
import { currentAccount } from "@/lib/identity/session";
import { getT } from "@/lib/i18n/server";
import { AccountForm } from "../../account/form";
import { AccountLink, Field, IdentityPage } from "../../account/ui";

export default async function DemoAdminLogin() {
  const [{ t }, user] = await Promise.all([getT(), currentAccount()]);
  if (user?.role === "admin") redirect("/admin");
  return (
    <IdentityPage title={t("Demo administrator sign-in", "የሙከራ አስተዳዳሪ መግቢያ")}>
      {demoAdminConfig() ? (
        <AccountForm
          task="demoAdminLogin"
          button={t("Open the review desk", "የግምገማ ገጹን ክፈት")}
        >
          <Field
            label={t("Admin email", "የአስተዳዳሪ ኢሜይል")}
            name="email"
            type="email"
            autoComplete="username"
            maxLength={254}
          />
          <Field
            label={t("Demo password", "የሙከራ ይለፍ ቃል")}
            name="password"
            type="password"
            autoComplete="current-password"
            maxLength={128}
          />
        </AccountForm>
      ) : (
        <p>
          {t(
            "Demo administrator sign-in is closed.",
            "የሙከራ አስተዳዳሪ መግቢያ ዝግ ነው።",
          )}
        </p>
      )}
      <AccountLink href="/shop">
        {t("Browse crafts", "ሥራዎችን ይመልከቱ")}
      </AccountLink>
    </IdentityPage>
  );
}
