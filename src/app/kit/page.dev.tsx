import Link from "next/link";
import { AddressChip, CopyField, ProofDrawer } from "@/components/controls";
import { TibebBand } from "@/components/tibeb-band";
import {
  Button,
  Disclosure,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LabelCard,
  LinkButton,
  NetworkBadge,
  SampleDataBadge,
  Select,
  Skeleton,
  Stamp,
  StatusPill,
  Stepper,
  Textarea,
  Toast,
} from "@/components/ui";
import type { Locale } from "@/lib/i18n";
import { LanguageToggle, LocaleProvider } from "@/lib/i18n/client";

const seed = "6e38e075fb19a42d";
const address = "11111111111111111111111111111111";

function Specimens({ locale }: { locale: Locale }) {
  const t = (en: string, am: string) => (locale === "en" ? en : am);
  const steps = [
    t("Maker", "ባለሙያ"),
    t("Craft", "ምርት"),
    t("Story", "ታሪክ"),
    t("Review", "ይመልከቱ"),
  ];
  return (
    <LocaleProvider locale={locale}>
      <section
        className="stack"
        lang={locale}
        aria-labelledby={`kit-${locale}`}
      >
        <h2 id={`kit-${locale}`}>{t("English", "አማርኛ")}</h2>
        <LanguageToggle />
        <div className="actions">
          <NetworkBadge locale={locale} />
          <SampleDataBadge locale={locale} />
        </div>
        {(["hairline", "edge", "tag"] as const).map((size) => (
          <TibebBand key={size} seed={seed} size={size} />
        ))}
        <LabelCard>
          <h3>{t("Passport checks", "የፓስፖርት ማረጋገጫዎች")}</h3>
          <div className="actions">
            {(["verified", "warning", "failed", "sample-data"] as const).map(
              (variant) => (
                <Stamp key={variant} variant={variant} locale={locale} />
              ),
            )}
          </div>
        </LabelCard>
        <div className="actions">
          <StatusPill>{t("Draft", "ረቂቅ")}</StatusPill>
          <StatusPill tone="success">{t("Recorded", "ተመዝግቧል")}</StatusPill>
          <StatusPill tone="warning">{t("Pending", "በመጠባበቅ ላይ")}</StatusPill>
          <StatusPill tone="danger">{t("Failed", "አልተሳካም")}</StatusPill>
        </div>
        <div className="actions">
          <Button>{t("Save", "አስቀምጥ")}</Button>
          <Button variant="secondary">{t("Back", "ተመለስ")}</Button>
          <Button variant="quiet">{t("Cancel", "ሰርዝ")}</Button>
          <Button disabled>{t("Waiting", "እየጠበቀ ነው")}</Button>
        </div>
        <div className="actions">
          <LinkButton href="/scan">{t("Scan", "ቃኝ")}</LinkButton>
          <LinkButton href="/shop" variant="secondary">
            {t("Shop", "ሱቅ")}
          </LinkButton>
          <LinkButton href="/" variant="quiet">
            {t("Home", "መነሻ")}
          </LinkButton>
        </div>
        <Input
          id={`name-${locale}`}
          label={t("Maker’s first name", "የባለሙያው ስም")}
          hint={t("Use a first name only.", "ስም ብቻ ይጻፉ።")}
        />
        <Textarea
          id={`story-${locale}`}
          label={t("Story", "ታሪክ")}
          error={t("Add the maker’s story.", "የባለሙያውን ታሪክ ያስገቡ።")}
        />
        <Select id={`craft-${locale}`} label={t("Craft", "ምርት")}>
          <option>{t("Weaving", "ሽመና")}</option>
        </Select>
        <Field
          id={`consent-${locale}`}
          label={t("The maker agreed.", "ባለሙያው ተስማምቷል።")}
        >
          <input type="checkbox" id={`consent-${locale}`} />
        </Field>
        <Stepper steps={steps} current={2} />
        <ProofDrawer
          title={t("Ownership record", "የባለቤትነት መዝገብ")}
          locale={locale}
        >
          <AddressChip address={address} locale={locale} />
        </ProofDrawer>
        <CopyField
          value={seed}
          label={t("Band seed", "የጥለት መነሻ")}
          locale={locale}
        />
        <AddressChip address={address} locale={locale} />
        <Disclosure title={t("What was checked?", "ምን ተረጋገጠ?")}>
          {t(
            "Compare the cooperative’s signature with the record.",
            "የማኅበሩን ፊርማ ከመዝገቡ ጋር ያነጻጽሩ።",
          )}
        </Disclosure>
        <Toast>{t("Draft saved.", "ረቂቁ ተቀምጧል።")}</Toast>
        <Skeleton label={t("Checking the record", "መዝገቡን እያረጋገጠ ነው")} />
        <EmptyState title={t("No passports yet", "እስካሁን ፓስፖርት የለም")}>
          <Link prefetch={false} href="/shop">{t("Browse the shop", "ሱቁን ይመልከቱ")}</Link>
        </EmptyState>
        <ErrorState title={t("Couldn’t reach Solana", "ከሶላና ጋር መገናኘት አልተቻለም")}>
          {t(
            "Check your connection and try again.",
            "ግንኙነትዎን ያረጋግጡና እንደገና ይሞክሩ።",
          )}
        </ErrorState>
      </section>
    </LocaleProvider>
  );
}

export default function Kit() {
  return (
    <main className="stack">
      <h1>
        Component kit · <span lang="am">የንድፍ ክፍሎች</span>
      </h1>
      <Specimens locale="en" />
      <Specimens locale="am" />
    </main>
  );
}
