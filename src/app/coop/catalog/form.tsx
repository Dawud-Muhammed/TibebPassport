"use client";
import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { DocumentImage } from "@/components/document-image";
import { Button, Input, Select, Textarea } from "@/components/ui";
import {
  categories,
  categoryLabels,
  statusLabels,
  type Product,
} from "@/lib/marketplace/product-model";
import { translator, type Locale } from "@/lib/i18n";
import { compressPhoto } from "../items/new/photo";

type Photo = Awaited<ReturnType<typeof compressPhoto>>;
type PhotoKind = "photo" | "makerPhoto" | "evidence";
type MakerProfile = Pick<
  Product,
  | "makerId"
  | "makerFirstName"
  | "makerRegion"
  | "practiceYears"
  | "skills"
  | "makerStory"
  | "makerPhoto"
>;
export function ProductForm({
  product,
  id,
  locale,
  makers = [],
}: {
  product?: Product;
  id: string;
  locale: Locale;
  makers?: MakerProfile[];
}) {
  const [makerSource, setMakerSource] = useState("");
  const selected = makers.find((p) => p.makerId === makerSource);
  const { t } = translator(locale),
    router = useRouter();
  const [notice, setNotice] = useState(""),
    [saving, setSaving] = useState(false);
  const [photos, setPhotos] = useState<Partial<Record<PhotoKind, Photo>>>({});
  const [loading, setLoading] = useState<Partial<Record<PhotoKind, boolean>>>(
    {},
  );
  const jobs = useRef({ photo: 0, makerPhoto: 0, evidence: 0 });
  async function choose(k: PhotoKind, input: HTMLInputElement) {
    input.setCustomValidity("");
    const file = input.files?.[0];
    if (!file) return;
    const job = ++jobs.current[k];
    setLoading((v) => ({ ...v, [k]: true }));
    setPhotos((v) => ({ ...v, [k]: undefined }));
    setNotice("");
    try {
      const image = await compressPhoto(file);
      if (job === jobs.current[k]) setPhotos((v) => ({ ...v, [k]: image }));
    } catch {
      if (job === jobs.current[k]) {
        const message = t(
          "Choose a JPEG, PNG or WebP photo under 20 MB.",
          "ከ20 ሜባ ያነሰ JPEG፣ PNG ወይም WebP ፎቶ ይምረጡ።",
        );
        input.setCustomValidity(message);
        setNotice(message);
      }
    } finally {
      if (job === jobs.current[k]) setLoading((v) => ({ ...v, [k]: false }));
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || Object.values(loading).some(Boolean)) return;
    const form = new FormData(event.currentTarget),
      submit =
        (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ===
        "submit";
    const payload = Object.fromEntries(form);
    setSaving(true);
    setNotice("");
    try {
      const response = await fetch("/api/catalog", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...payload,
          ...photos,
          id,
          ...(makerSource ? { makerSource } : {}),
          version: product?.version ?? 0,
          consent: form.get("consent") === "on",
          allowArchive: form.get("allowArchive") === "on",
          submit,
          ...Object.fromEntries(
            [
              "priceEtb",
              "stock",
              "weightGrams",
              "hoursToMake",
              "practiceYears",
            ].map((field) => [field, Number(form.get(field))]),
          ),
        }),
      });
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error?.message);
      }
      router.push("/coop/catalog/" + id);
      router.refresh();
    } catch (error) {
      setNotice(
        error instanceof Error && error.message
          ? error.message
          : t("Could not save. Try again.", "ማስቀመጥ አልተቻለም። እንደገና ይሞክሩ።"),
      );
    } finally {
      setSaving(false);
    }
  }
  function photoField(kind: PhotoKind, label: string, path?: string) {
    const value = photos[kind],
      src = value ? "data:image/webp;base64," + value.data : path;
    return (
      <div>
        <Input
          id={kind}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          label={label}
          required={kind !== "makerPhoto" && !path && !value}
          onChange={(e) => void choose(kind, e.currentTarget)}
        />
        {loading[kind] && (
          <p role="status">{t("Preparing photo…", "ፎቶ በማዘጋጀት ላይ…")}</p>
        )}
        {src && (
          <DocumentImage
            src={src}
            width={240}
            height={180}
            alt={label}
            className="catalog-preview"
          />
        )}
      </div>
    );
  }
  function field(
    key: keyof Product,
    label: string,
    number?: { step?: string; max: number; min?: number },
    maxLength = 80,
  ) {
    return (
      <Input
        id={key}
        name={key}
        label={label}
        required
        defaultValue={String(
          (selected && key in selected
            ? selected[key as keyof MakerProfile]
            : undefined) ??
            product?.[key] ??
            (key === "stock" ? 1 : ""),
        )}
        type={number ? "number" : "text"}
        min={number?.min ?? (number ? 1 : undefined)}
        max={number?.max}
        maxLength={number ? undefined : maxLength}
        step={number?.step ?? (number ? "1" : undefined)}
      />
    );
  }
  return (
    <form className="catalog-form stack" onSubmit={save}>
      <fieldset>
        <legend>{t("The craft", "የእጅ ሥራው")}</legend>
        {field("title", t("Craft name", "የዕቃው ስም"))}
        <Select
          id="category"
          name="category"
          label={t("Category", "ምድብ")}
          required
          defaultValue={product?.category ?? ""}
        >
          <option value="">{t("Choose a category", "ምድብ ይምረጡ")}</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {categoryLabels[c][locale === "am" ? 1 : 0]}
            </option>
          ))}
        </Select>
        {photoField(
          "photo",
          t("Craft photo for shoppers", "የዕቃው ፎቶ ለገዢዎች"),
          product?.image,
        )}
        {photoField(
          "evidence",
          t(
            "Photo of the craft being made, for the reviewer",
            "ለገምጋሚው ዕቃው ሲሠራ የተነሳ ፎቶ",
          ),
          product ? "/api/catalog/evidence/" + id : undefined,
        )}
        {field("materials", t("Materials", "ግብዓቶች"), undefined, 240)}
        {field("size", t("Size or dimensions", "መጠን"), undefined, 120)}
        <div className="catalog-pair">
          {field("priceEtb", t("Price per piece in birr", "የአንዱ ዋጋ በብር"), {
            step: "0.01",
            min: 0.01,
            max: 100000000,
          })}
          {field("stock", t("Number of pieces", "የዕቃዎች ብዛት"), { max: 25 })}
          {field(
            "weightGrams",
            t("Weight per piece in grams", "የአንዱ ክብደት በግራም"),
            { max: 100000 },
          )}
          {field(
            "hoursToMake",
            t("Hours to make one piece", "አንዱን ለመሥራት የፈጀ ሰዓት"),
            { step: "any", min: 0.01, max: 100000 },
          )}
        </div>
        <Textarea
          id="care"
          name="care"
          required
          maxLength={600}
          defaultValue={product?.care}
          label={t("How to care for this craft", "ዕቃውን እንዴት መጠበቅ ይቻላል?")}
        />
      </fieldset>
      <fieldset key={makerSource}>
        <legend>{t("Meet the maker", "ባለሙያውን ይተዋወቁ")}</legend>
        {makers.length > 0 && (
          <Select
            id="existingMaker"
            label={t("Maker profile", "የባለሙያ መረጃ")}
            value={makerSource}
            onChange={(e) => {
              jobs.current.makerPhoto++;
              setPhotos((old) => ({ ...old, makerPhoto: undefined }));
              setLoading((old) => ({ ...old, makerPhoto: false }));
              setMakerSource(e.target.value);
            }}
          >
            <option value="">{t("New maker", "አዲስ ባለሙያ")}</option>
            {makers.map((p) => (
              <option key={p.makerId} value={p.makerId}>
                {p.makerFirstName} · {p.makerRegion}
              </option>
            ))}
          </Select>
        )}
        {field("makerFirstName", t("Public first name", "በይፋ የሚታይ ስም"))}
        {field("makerRegion", t("Maker’s region", "የባለሙያው ክልል"))}
        {field("skills", t("Craft skills", "የሙያ ክህሎቶች"), undefined, 200)}
        {field("practiceYears", t("Years of practice", "የሙያ ልምድ በዓመት"), {
          min: 0,
          max: 100,
        })}
        {photoField(
          "makerPhoto",
          t("Maker’s photo (optional)", "የባለሙያው ፎቶ (አማራጭ)"),
          selected?.makerPhoto ?? product?.makerPhoto,
        )}
        <Textarea
          id="makerStory"
          name="makerStory"
          label={t("Maker’s story", "የባለሙያው ታሪክ")}
          required
          maxLength={1200}
          defaultValue={selected?.makerStory ?? product?.makerStory}
        />
        <label className="register-checkbox">
          <input name="consent" type="checkbox" required />
          {t(
            "The maker agreed to publish these details, the story and the selected photos.",
            "ባለሙያው ይህ መረጃ፣ ታሪክና የተመረጡት ፎቶዎች በይፋ እንዲታዩ ፈቅደዋል።",
          )}
        </label>
        <label className="register-checkbox">
          <input type="checkbox" name="allowArchive" />
          {t(
            "Optional. The maker also agreed to a permanent public copy of the signed story. Copies on Arweave cannot be erased if the maker later withdraws permission.",
            "አማራጭ። ባለሙያው የተፈረመው ታሪክ በቋሚነት በይፋ እንዲቀመጥ ፈቅደዋል። በኋላ ፈቃዱ ቢመለስም በArweave የተቀመጠውን ቅጂ መሰረዝ አይቻልም።",
          )}
        </label>
      </fieldset>
      {notice && <p role="alert">{notice}</p>}
      <div className="actions">
        <Button
          type="submit"
          value="submit"
          disabled={saving || Object.values(loading).some(Boolean)}
        >
          {t("Send for review", "ለግምገማ ይላኩ")}
        </Button>
        <Button
          variant="secondary"
          type="submit"
          value="save"
          disabled={saving || Object.values(loading).some(Boolean)}
        >
          {t("Save draft", "ረቂቅ ያስቀምጡ")}
        </Button>
      </div>
    </form>
  );
}
export function ProductControls({
  p,
  reviewer,
  seller,
  locale,
}: {
  p: Product;
  reviewer: boolean;
  seller: boolean;
  locale: Locale;
}) {
  const { t } = translator(locale),
    router = useRouter(),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const choices: { value: string; label: string }[] = [];
  if (reviewer && p.status === "submitted")
    choices.push({ value: "review", label: t("Start review", "ግምገማ ይጀምሩ") });
  if (reviewer && p.status === "under_review")
    choices.push(
      {
        value: "approve",
        label: t("Approve and create passports", "አጽድቀው ፓስፖርቶችን ይፍጠሩ"),
      },
      { value: "changes", label: t("Request changes", "ማስተካከያ ይጠይቁ") },
    );
  if (reviewer && p.status === "approving")
    choices.push({
      value: "approve",
      label: t("Resume passport creation", "ፓስፖርት መፍጠር ይቀጥሉ"),
    });
  if ((seller || reviewer) && p.status === "approved")
    choices.push({
      value: "list",
      label: t("Publish in the shop", "ለሽያጭ ያቅርቡ"),
    });
  if ((seller || reviewer) && p.status === "listed")
    choices.push({
      value: "unlist",
      label: t("Take off the shop", "ከገበያ ያንሱ"),
    });
  if (reviewer && p.status === "approved")
    choices.push({
      value: "replace",
      label: t("Replace one passport", "አንድ ፓስፖርት ይተኩ"),
    });
  if (p.status !== "removed")
    choices.push(
      {
        value: "remove",
        label: t(
          "Remove craft and revoke its passports",
          "ዕቃውን ያንሱና ፓስፖርቶቹን ይሰርዙ",
        ),
      },
      {
        value: "withdraw",
        label: t(
          "Withdraw maker consent and hide story",
          "የባለሙያውን ፈቃድ ይመልሱና ታሪኩን ይደብቁ",
        ),
      },
    );
  if (p.status === "removed" && !p.history.some((e) => e.action === "withdraw"))
    choices.push({
      value: "withdraw",
      label: t(
        "Withdraw maker consent and hide story",
        "የባለሙያውን ፈቃድ ይመልሱና ታሪኩን ይደብቁ",
      ),
    });
  const [action, setAction] = useState("");
  if (!choices.length) return null;
  async function update(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    const form = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/catalog", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: p.id,
          version: p.version,
          action,
          note: String(form.get("note") ?? ""),
          ...(action === "replace" ? { unitId: form.get("unitId") } : {}),
        }),
      });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error?.message);
      }
      setAction("");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : t("Please try again.", "እንደገና ይሞክሩ።"),
      );
      router.refresh();
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={update} className="catalog-form stack">
      <p>
        {statusLabels[p.status][locale === "am" ? 1 : 0]} · {p.units.length} /{" "}
        {p.stock} {t("passports created", "የተፈጠሩ ፓስፖርቶች")}
      </p>
      <Select
        id="craft-action"
        label={t("Next action", "ቀጣይ ድርጊት")}
        required
        value={action}
        onChange={(e) => setAction(e.target.value)}
      >
        <option value="">{t("Choose an action", "ድርጊት ይምረጡ")}</option>
        {choices.map((c) => (
          <option key={c.value} value={c.value}>
            {c.label}
          </option>
        ))}
      </Select>
      {action === "replace" && (
        <Select
          id="unitId"
          name="unitId"
          label={t("Passport to replace", "የሚተካው ፓስፖርት")}
        >
          {p.units.map((u, i) => (
            <option value={u.id} key={u.id}>
              {i + 1} · {u.assetAddress}
            </option>
          ))}
        </Select>
      )}
      {["changes", "remove", "withdraw", "replace"].includes(action) && (
        <Textarea
          id="note"
          name="note"
          maxLength={500}
          required
          label={t("Reason", "ምክንያት")}
        />
      )}
      {action && (
        <Button type="submit" disabled={busy}>
          {choices.find((c) => c.value === action)?.label}
        </Button>
      )}
      {busy && (
        <p role="status">
          {t(
            "Saving. Creating passports can take a few minutes.",
            "በማስቀመጥ ላይ። ፓስፖርቶችን መፍጠር ጥቂት ደቂቃዎች ሊወስድ ይችላል።",
          )}
        </p>
      )}
      {message && <p role="alert">{message}</p>}
    </form>
  );
}
