"use client";

import { useState, useEffect, useRef, useSyncExternalStore } from "react";
import type { FormEvent } from "react";
import { DocumentImage } from "@/components/document-image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Input, Select, Stepper, Textarea } from "@/components/ui";
import { PassportMaker } from "@/components/passport-maker";
import type { Maker } from "@/lib/domain/types";
import { useT } from "@/lib/i18n/client";
import {
  RegistrationError,
  submitWithProgress,
} from "@/lib/registration-client";
import {
  draftStorage,
  emptyDraft,
  invalidFields,
  loadDraft,
  registrationPayload,
} from "./model";
import type { Draft, DraftField } from "./model";
import { compressPhoto } from "./photo";

type Props = { makers: Maker[]; fallback: Maker };
type Phase = "signing" | "recording" | "confirming";
const subscribe = () => () => {};
export function Wizard(props: Props) {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const { t } = useT();
  return hydrated ? (
    <DraftWizard {...props} />
  ) : (
    <p role="status">{t("Opening your draft…", "ረቂቁን በመክፈት ላይ…")}</p>
  );
}

function DraftWizard({ makers, fallback }: Props) {
  const { locale, t } = useT(),
    router = useRouter();
  const [d, setD] = useState(loadDraft),
    [invalid, setInvalid] = useState<DraftField[]>([]),
    [notice, setNotice] = useState("");
  const [phase, setPhase] = useState<Phase | null>(null),
    [busyPhoto, setBusyPhoto] = useState(false);
  const [storageIssue, setStorageIssue] = useState(false);
  const photoJob = useRef(0),
    sending = useRef(false);
  const steps = [
    t("Maker", "ባለሙያ"),
    t("Craft", "የእጅ ሥራ"),
    t("Story", "ታሪክ"),
    t("Review and vouch", "ይከልሱና ይመስክሩ"),
  ];
  const labels: Partial<Record<DraftField, string>> = {
    firstName: t("First name", "ስም"),
    years: t("Years of practice", "የሙያ ልምድ በዓመት"),
    region: t("Region", "ክልል"),
    title: t("Craft title", "የዕቃው ስም"),
    category: t("Category", "ዓይነት"),
    materials: t("Materials", "ግብዓቶች"),
    hours: t("Hours to make", "የሥራ ሰዓት"),
    price: t("Price in ETB", "ዋጋ በብር"),
    english: t("English story", "ታሪክ በእንግሊዝኛ"),
    amharic: t("Amharic story (optional)", "ታሪክ በአማርኛ (አማራጭ)"),
  };
  const selected =
    makers.find((m) => m.id === d.makerChoice) ??
    (d.makerChoice === "sample" ? fallback : null);
  const maker = selected ?? {
    id: "preview",
    firstName: { en: d.firstName },
    practiceYears: Number(d.years),
    region: { en: d.region },
    sampleData: true,
  };
  const makerName = maker.firstName[locale] ?? maker.firstName.en;
  const story = {
    en: d.english.trim(),
    ...(d.amharic.trim() ? { am: d.amharic.trim() } : {}),
  };
  const progressLabels = {
    signing: t("Signing as the cooperative", "ማኅበሩ በመፈረም ላይ"),
    recording: t("Recording on Solana", "በሶላና ላይ በመመዝገብ ላይ"),
    confirming: t("Confirming", "በማረጋገጥ ላይ"),
  };

  useEffect(() => {
    try {
      localStorage.setItem(draftStorage, JSON.stringify(d));
    } catch {
      queueMicrotask(() => setStorageIssue(true));
    }
  }, [d]);
  function update<K extends keyof Draft>(field: K, value: Draft[K]) {
    setD((old) => ({
      ...old,
      ...(["makerChoice", "firstName", "years", "region"].includes(field)
        ? { consentAt: null }
        : {}),
      ...(field !== "vouch" && field !== "step" ? { vouch: false } : {}),
      [field]: value,
    }));
    setInvalid((old) => old.filter((k) => k !== field));
    setNotice("");
  }
  function error(field: DraftField) {
    if (!invalid.includes(field)) return undefined;
    if (field === "consentAt")
      return t(
        "Confirm the maker’s consent before continuing.",
        "ከመቀጠልዎ በፊት የባለሙያውን ፈቃድ ያረጋግጡ።",
      );
    if (field === "vouch")
      return t(
        "Confirm the cooperative’s statement before submitting.",
        "ከመላክዎ በፊት የማኅበሩን ምስክርነት ያረጋግጡ።",
      );
    if (field === "photo")
      return t(
        "Choose a craft photo or the sample illustration.",
        "የዕቃውን ፎቶ ወይም የናሙናውን ስዕል ይምረጡ።",
      );
    if (field === "years")
      return t(
        "Enter a whole number from 0 to 100.",
        "ከ0 እስከ 100 ያለ ሙሉ ቁጥር ያስገቡ።",
      );
    if (field === "hours" || field === "price")
      return t("Enter a positive amount.", "ከዜሮ የሚበልጥ መጠን ያስገቡ።");
    return t("Complete this field before continuing.", "ከመቀጠልዎ በፊት ይህን ይሙሉ።");
  }
  function field(
    key:
      | "firstName"
      | "region"
      | "title"
      | "category"
      | "materials"
      | "years"
      | "hours"
      | "price",
    numeric = false,
  ) {
    return (
      <Input
        id={key}
        label={labels[key] ?? key}
        value={d[key]}
        onChange={(e) => update(key, e.target.value)}
        maxLength={key === "materials" ? 240 : 80}
        type={numeric ? "number" : "text"}
        step={key === "years" ? "1" : "any"}
        error={error(key)}
      />
    );
  }
  async function photo(file?: File) {
    if (!file) return;
    const job = ++photoJob.current;
    update("photo", null);
    setBusyPhoto(true);
    setNotice("");
    try {
      const image = await compressPhoto(file);
      if (job === photoJob.current) update("photo", image);
    } catch {
      if (job === photoJob.current)
        setNotice(
          t(
            "Choose a JPEG, PNG or WebP image under 20 MB and try again.",
            "ከ20 ሜጋባይት ያነሰ JPEG፣ PNG ወይም WebP ፎቶ ይምረጡና እንደገና ይሞክሩ።",
          ),
        );
    } finally {
      if (job === photoJob.current) setBusyPhoto(false);
    }
  }
  async function advance(event: FormEvent) {
    event.preventDefault();
    if (sending.current || busyPhoto) return;
    const bad = invalidFields(d, d.step);
    if (bad.length) {
      setInvalid(bad);
      document.getElementById(bad[0] ?? "")?.focus();
      return;
    }
    if (d.step < 3) {
      update("step", d.step + 1);
      return;
    }
    sending.current = true;
    setNotice("");
    try {
      const payload = registrationPayload(d, makers, fallback);
      // Every retry reuses the same ID, consent timestamp and content.
      setD((old) => ({ ...old, locked: true }));
      setPhase("signing");
      const result = await submitWithProgress(payload, setPhase);
      try {
        localStorage.removeItem(draftStorage);
      } catch {
        /* The confirmed item is available without browser storage. */
      }
      router.push(`/coop/items/${result.id}`);
    } catch (cause) {
      const code =
        cause instanceof RegistrationError ? cause.code : "SERVICE_UNAVAILABLE";
      const messages: Record<string, string> = {
        INSUFFICIENT_FUNDS: t(
          "The cooperative wallet needs Devnet test SOL. Fund it, then retry this draft.",
          "የማኅበሩ ቦርሳ የዴቭኔት ሙከራ SOL ያስፈልገዋል። ከሞሉት በኋላ ይህንን ረቂቅ እንደገና ይላኩ።",
        ),
        MINT_LIMIT: t(
          "The registration limit has been reached. Keep this draft and retry after the limit resets.",
          "የምዝገባ ገደቡ ደርሷል። ረቂቁን አስቀምጠው ገደቡ ሲነሳ ይሞክሩ።",
        ),
        ACCESS_REQUIRED: t(
          "Your cooperative session has expired. Open the console to sign in, then retry.",
          "የማኅበሩ መግቢያ ጊዜ አልቋል። ወደ ማኅበሩ ገጽ ይግቡና እንደገና ይሞክሩ።",
        ),
        REGISTRATION_CONFLICT: t(
          "This ID already belongs to a different draft. Open the item dashboard before starting again.",
          "ይህ መለያ ለሌላ ረቂቅ ተይዟል። እንደገና ከመጀመርዎ በፊት የዕቃዎችን ገጽ ይክፈቱ።",
        ),
      };
      setNotice(
        messages[code] ??
          t(
            "Registration could not be confirmed. Retry this draft to check the same passport.",
            "ምዝገባው አልተረጋገጠም። ያንኑ ፓስፖርት ለማረጋገጥ ይህንኑ ረቂቅ እንደገና ይላኩ።",
          ),
      );
      setPhase(null);
      sending.current = false;
    }
  }
  return (
    <div className="registration-workspace">
      <Stepper steps={steps} current={d.step} />
      <form
        noValidate
        onSubmit={(e) => {
          void advance(e);
        }}
        className="registration-form stack"
      >
        <h2>{steps[d.step]}</h2>
        {d.step === 0 && (
          <>
            <Select
              id="makerChoice"
              label={t("Maker", "ባለሙያ")}
              value={d.makerChoice}
              onChange={(e) => {
                update("makerChoice", e.target.value);
                update("consentAt", null);
              }}
            >
              <option value="new">{t("Add a maker", "አዲስ ባለሙያ ያክሉ")}</option>
              {makers.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.firstName[locale] ?? m.firstName.en}
                </option>
              ))}
              {!makers.some((m) => m.id === fallback.id) && (
                <option value="sample">
                  {fallback.firstName[locale] ?? fallback.firstName.en}
                </option>
              )}
            </Select>
            {d.makerChoice === "new" ? (
              <>
                <div className="registration-pair">
                  {field("firstName")}
                  {field("years", true)}
                </div>
                {field("region")}
              </>
            ) : (
              <p>
                {maker.region[locale] ?? maker.region.en} ·{" "}
                {t(
                  `${maker.practiceYears} years of practice`,
                  `${maker.practiceYears} ዓመት ልምድ`,
                )}
              </p>
            )}
            <label className="register-checkbox">
              <input
                type="checkbox"
                id="consentAt"
                checked={!!d.consentAt}
                onChange={(e) =>
                  update(
                    "consentAt",
                    e.target.checked ? new Date().toISOString() : null,
                  )
                }
              />
              {t(
                "The maker agreed to share their name and story publicly.",
                "ባለሙያው ስማቸውና ታሪካቸው በይፋ እንዲጋራ ፈቅደዋል።",
              )}
            </label>
            {error("consentAt") && <p role="alert">{error("consentAt")}</p>}
          </>
        )}
        {d.step === 1 && (
          <>
            {field("title")}
            {field("category")}
            {field("materials")}
            <div className="registration-pair">
              {field("hours", true)}
              {field("price", true)}
            </div>
            <Input
              id="photo"
              label={t("Craft photo", "የዕቃው ፎቶ")}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hint={t(
                "JPEG, PNG or WebP. We resize it for the passport.",
                "JPEG፣ PNG ወይም WebP። ለፓስፖርቱ ሲባል መጠኑ ይቀነሳል።",
              )}
              onChange={(e) => {
                void photo(e.target.files?.[0]);
              }}
              error={error("photo")}
            />
            {busyPhoto && (
              <p role="status">
                {t("Preparing your photo…", "ፎቶውን በማዘጋጀት ላይ…")}
              </p>
            )}
            {d.photo && d.photo !== "sample" && (
              <figure className="registration-photo">
                <DocumentImage
                  src={`data:image/webp;base64,${d.photo.data}`}
                  alt={d.title || t("Uploaded craft", "የተጫነ የእጅ ሥራ")}
                  width={320}
                  height={200}
                />
                <figcaption role="status">
                  {t(
                    `Photo ready · ${Math.ceil((d.photo.data.length * 0.75) / 1000)} KB`,
                    `ፎቶው ዝግጁ ነው · ${Math.ceil((d.photo.data.length * 0.75) / 1000)} ኪሎባይት`,
                  )}
                </figcaption>
              </figure>
            )}
            <label className="register-checkbox">
              <input
                type="checkbox"
                checked={d.photo === "sample"}
                disabled={busyPhoto}
                onChange={(e) =>
                  update("photo", e.target.checked ? "sample" : null)
                }
              />
              {t("Use the sample scarf illustration", "የናሙናውን ሻርፕ ስዕል ተጠቀም")}
            </label>
          </>
        )}
        {d.step === 2 && (
          <>
            <Textarea
              id="english"
              label={labels.english!}
              hint={t("How did you learn this craft?", "ይህን ሙያ እንዴት ተማሩ?")}
              maxLength={1200}
              value={d.english}
              onChange={(e) => update("english", e.target.value)}
              error={error("english")}
              rows={5}
            />
            <span className="register-count">{d.english.length} / 1200</span>
            <Textarea
              id="amharic"
              label={labels.amharic!}
              lang="am"
              maxLength={1200}
              value={d.amharic}
              onChange={(e) => update("amharic", e.target.value)}
              error={error("amharic")}
              rows={3}
            />
            <span className="register-count">{d.amharic.length} / 1200</span>
            {d.english.trim() && (
              <aside
                className="register-preview"
                aria-label={t("Passport preview", "የፓስፖርት ቅድመ እይታ")}
              >
                <PassportMaker maker={maker} locale={locale} story={story} />
              </aside>
            )}
          </>
        )}
        {d.step === 3 && (
          <>
            <dl className="registration-summary">
              {[
                [t("Maker", "ባለሙያ"), makerName],
                [labels.title, d.title],
                [labels.category, d.category],
                [labels.materials, d.materials],
                [labels.hours, d.hours],
                [labels.price, d.price],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <p className="vouch-quote">
              {t(
                `We confirm that ${makerName} made this item by hand with our cooperative.`,
                `${makerName} ይህንን ዕቃ ከማኅበራችን ጋር በእጃቸው እንደሠሩት እናረጋግጣለን።`,
              )}
            </p>
            <label className="register-checkbox">
              <input
                type="checkbox"
                id="vouch"
                checked={d.vouch}
                disabled={d.locked}
                onChange={(e) => update("vouch", e.target.checked)}
              />
              {t("I confirm this vouch.", "ይህን ምስክርነት አረጋግጣለሁ።")}
            </label>
            {error("vouch") && <p role="alert">{error("vouch")}</p>}
          </>
        )}
        {notice && (
          <p role="alert" className="registration-error">
            {notice}
          </p>
        )}
        {phase && <p role="status">{progressLabels[phase]}…</p>}
        <div className="actions">
          {d.step > 0 && !d.locked && (
            <Button
              variant="quiet"
              onClick={() => {
                setInvalid([]);
                update("step", d.step - 1);
              }}
            >
              {t("Back", "ተመለስ")}
            </Button>
          )}
          <Button type="submit" disabled={!!phase || busyPhoto}>
            {d.step === 3
              ? t("Vouch and record on Solana", "ይመስክሩና በሶላና ላይ ይመዝግቡ")
              : t("Continue", "ቀጥል")}
          </Button>
        </div>
        {d.locked && !phase && (
          <div className="actions">
            <Link href="/coop/items" prefetch={false}>
              {t("Open item dashboard", "የዕቃዎችን ገጽ ክፈት")}
            </Link>
            <Button
              variant="quiet"
              onClick={() => {
                setD(emptyDraft());
                setNotice("");
                setInvalid([]);
              }}
            >
              {t("Start a different craft", "ሌላ ዕቃ መመዝገብ ጀምር")}
            </Button>
          </div>
        )}
        {storageIssue && (
          <p role="status">
            {t(
              "This browser cannot save the draft. Keep this page open.",
              "ይህ አሳሽ ረቂቁን ማስቀመጥ አልቻለም። ገጹን ክፍት ያቆዩ።",
            )}
          </p>
        )}
      </form>
    </div>
  );
}
