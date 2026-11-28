import { DocumentImage } from "@/components/document-image";
import { LinkButton, NetworkBadge, SampleDataBadge } from "@/components/ui";
import { addressSchema } from "@/lib/domain/schemas";
import { getPublicEnv } from "@/lib/env-public";
import { getT } from "@/lib/i18n/server";
import { walletAddress } from "@/lib/solana/keys";
import { getStore, getStoreDriver, type RecordStore } from "@/lib/store";
import { seedIds } from "@/lib/store/snapshot";
import "./demo.css";

export async function generateMetadata() {
  const { t } = await getT();
  return {
    title: t("Judges’ walkthrough · Tibeb Passport", "የዳኞች መምሪያ · ጥበብ ፓስፖርት"),
  };
}

async function findPassport(store: RecordStore, id: string, origin: string) {
  const [item, document] = await Promise.all([
    store.get("items", id),
    store.get("stories", id),
  ]);
  if (
    item?.id !== id ||
    !item.sampleData ||
    !document?.tibeb.sampleData ||
    document.tibeb.craft.id !== id
  )
    return null;
  const url = new URL(document.external_url);
  const address = addressSchema.safeParse(
    url.pathname.match(/^\/p\/([^/]+)$/)?.[1],
  );
  if (
    url.origin !== origin ||
    !address.success ||
    (item.assetAddress && item.assetAddress !== address.data)
  )
    return null;
  return {
    href: "/p/" + address.data,
    recorded: Boolean(item.assetAddress),
    listed: item.listed,
  };
}

export default async function DemoPage() {
  const { t, locale } = await getT();
  const origin = getPublicEnv().NEXT_PUBLIC_APP_URL;
  const store = getStore();
  const readOnly = getStoreDriver() === "snapshot";
  const [sample, forged] = await Promise.all([
    findPassport(store, seedIds.genuine, origin).catch(() => null),
    findPassport(store, seedIds.lookalike, origin).catch(() => null),
  ]);
  let buyer: string | undefined;
  try {
    buyer = walletAddress("buyer");
  } catch {
    /* The public holdings form also works without a configured demo wallet. */
  }
  const shop = "/shop/" + seedIds.genuine;
  const steps = [
    {
      title: t("Meet the maker", "ሠሪውን ይወቁ"),
      text: sample?.recorded
        ? t(
            "Read the maker’s story and see who vouched for this scarf. Open the four checks for the live result.",
            "የሠሪውን ታሪክ ያንብቡና ለሻርፑ ማን እንደመሰከረ ይመልከቱ። የአሁኑን ውጤት ለማየት አራቱን ማረጋገጫዎች ይክፈቱ።",
          )
        : sample
          ? t(
              "The signed story is ready. Recording on Devnet is pending, and the passport page shows the live checks.",
              "የተፈረመው ታሪክ ዝግጁ ነው። የDevnet ምዝገባ በመጠበቅ ላይ ነው፤ የፓስፖርቱ ገጽ የአሁኑን ፍተሻ ያሳያል።",
            )
          : t(
              "A passport link is unavailable. Open the sample scarf to read its maker’s story.",
              "የፓስፖርቱ አገናኝ አልተገኘም። የሠሪውን ታሪክ ለማንበብ የናሙናውን ሻርፕ ይክፈቱ።",
            ),
      action: sample
        ? t("Open sample passport", "የናሙና ፓስፖርቱን ክፈት")
        : t("Read the sample story", "የናሙናውን ታሪክ አንብብ"),
      href: sample?.href ?? shop,
    },
    {
      title: t("Compare a lookalike", "አስመሳዩን ያነጻጽሩ"),
      text: forged?.recorded
        ? t(
            "This lookalike uses a different issuer. Open its passport and inspect the cooperative check.",
            "አስመሳዩን ያወጣው ሌላ አካል ነው። ፓስፖርቱን ከፍተው የማኅበሩን ማረጋገጫ ይመልከቱ።",
          )
        : forged
          ? t(
              "The lookalike story is staged. Its issuer comparison needs a confirmed Devnet registration.",
              "የአስመሳዩ ታሪክ ተዘጋጅቷል። የሰጪውን ማንነት ለማወዳደር የተረጋገጠ የDevnet ምዝገባ ያስፈልጋል።",
            )
          : t(
              "A forged passport link is unavailable. Recheck this guide after the lookalike is registered on Devnet.",
              "የአስመሳዩ ፓስፖርት አገናኝ አልተገኘም። አስመሳዩ በDevnet ሲመዘገብ ይህን መምሪያ እንደገና ይመልከቱ።",
            ),
      action: forged
        ? t("Open forged passport", "የአስመሳዩን ፓስፖርት ክፈት")
        : t("Recheck demo records", "የሙከራ መዛግብትን ዳግም ፈትሽ"),
      href: forged?.href ?? "/demo",
    },
    {
      title: t("Scan the hang tag", "የዕቃውን መለያ ይቃኙ"),
      text: t(
        "Use the camera on a printed tag, or paste the passport link into the scanner.",
        "የታተመውን መለያ በካሜራ ይቃኙ፤ ወይም የፓስፖርቱን አገናኝ በቃኚው ውስጥ ይለጥፉ።",
      ),
      action: t("Open scanner", "ቃኚውን ክፈት"),
      href: "/scan",
    },
    {
      title: t("Buy with the demo wallet", "በሙከራ ቦርሳ ይግዙ"),
      text:
        sample?.recorded && sample.listed
          ? t(
              "The shop checks the current owner. When the scarf is available, review the cooperative’s share and confirm with Devnet test SOL.",
              "ገበያው የአሁኑን ባለቤት ያጣራል። ሻርፑ ካለ የማኅበሩን ድርሻ ተመልክተው በDevnet የሙከራ SOL ያረጋግጡ።",
            )
          : t(
              "Preview the scarf in the shop. Checkout opens once a recorded, verified scarf is listed and the cooperative owns it.",
              "ሻርፑን በገበያው ይመልከቱ። ግዢ የሚቻለው ሻርፑ ሲመዘገብ፣ ሲረጋገጥና ማኅበሩ በባለቤትነት ለሽያጭ ሲያቀርበው ነው።",
            ),
      action:
        sample?.recorded && sample.listed
          ? t("Open demo checkout", "የሙከራ ግዢውን ክፈት")
          : t("Preview the scarf", "ሻርፑን ተመልከት"),
      href: shop + "?mode=demo",
    },
    {
      title: t("Find the delivered passport", "የደረሰውን ፓስፖርት ያግኙ"),
      text: buyer
        ? t(
            "Open the demo buyer’s wallet to see which passports it holds on Devnet.",
            "በDevnet ያሉትን ፓስፖርቶች ለማየት የሙከራ ገዢውን ቦርሳ ይክፈቱ።",
          )
        : t(
            "Connect a wallet or paste its public address to look up the passports it holds.",
            "ቦርሳው የያዛቸውን ፓስፖርቶች ለማየት ያገናኙት ወይም ይፋዊ አድራሻውን ይለጥፉ።",
          ),
      action: t("View My Passports", "ፓስፖርቶቼን ተመልከት"),
      href: buyer ? "/me?wallet=" + buyer : "/me",
    },
  ];
  return (
    <main className="demo-guide">
      <header className="demo-intro">
        <div>
          <div className="actions">
            <SampleDataBadge locale={locale} />
            <NetworkBadge locale={locale} />
          </div>
          <h1>{t("Follow one scarf’s passport", "የአንድ ሻርፕን ፓስፖርት ይከተሉ")}</h1>
          <p>
            {t(
              "A five-step walkthrough for judges, from the maker’s story to the buyer’s wallet.",
              "ለዳኞች የተዘጋጀ አምስት ደረጃዎች ያሉት መምሪያ፣ ከሠሪው ታሪክ እስከ ገዢው ቦርሳ።",
            )}
          </p>
        </div>
        <DocumentImage
          eager
          alt={t(
            "Illustration of the sample handwoven scarf",
            "የናሙናው በእጅ የተሸመነ ሻርፕ ስዕል",
          )}
          src="/demo/scarf.svg"
          width={360}
          height={270}
        />
      </header>
      <ol className="demo-steps">
        {steps.map((step, i) => (
          <li key={step.title}>
            <div>
              <h2>{step.title}</h2>
              <p>{step.text}</p>
            </div>
            <LinkButton
              href={step.href}
              variant={i === 0 ? "primary" : "secondary"}
            >
              {step.action}
            </LinkButton>
          </li>
        ))}
      </ol>
      <section className="demo-register">
        <div>
          <h2>{t("Try the cooperative console", "የማኅበሩን መቆጣጠሪያ ይሞክሩ")}</h2>
          <p>
            {readOnly
              ? sample
                ? t(
                    "The published catalog is read-only. Additional registrations require a writable shared store. You can explore the existing sample passport.",
                    "የታተመው መዝገብ ለንባብ ብቻ ነው። አዲስ ምዝገባ መጻፍ የሚቻልበት የጋራ መዝገብ ይፈልጋል። ያለውን የናሙና ፓስፖርት ይመልከቱ።",
                  )
                : t(
                    "There is no published sample registry here yet. Additional registrations require a writable shared store. You can still read the sample scarf’s story.",
                    "እዚህ የታተመ የናሙና መዝገብ እስካሁን የለም። አዲስ ምዝገባ መጻፍ የሚቻልበት የጋራ መዝገብ ይፈልጋል። የናሙና ሻርፑን ታሪክ ማንበብ ይችላሉ።",
                  )
              : t(
                  "Start a new record with maker consent. The cooperative’s access rules and registration limits apply.",
                  "በሠሪው ፈቃድ አዲስ መዝገብ ይጀምሩ። የማኅበሩ የመግቢያና የምዝገባ ገደቦች ይሠራሉ።",
                )}
          </p>
        </div>
        {readOnly ? (
          <LinkButton href={sample?.href ?? shop} variant="secondary">
            {t("Explore the sample scarf", "የናሙናውን ሻርፕ ይመልከቱ")}
          </LinkButton>
        ) : (
          <LinkButton href="/coop/items/new" variant="secondary">
            {t("Register another sample scarf", "ሌላ የናሙና ሻርፕ መዝግብ")}
          </LinkButton>
        )}
      </section>
    </main>
  );
}
