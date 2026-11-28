import { DocumentImage } from "@/components/document-image";
import { LinkButton, SampleDataBadge } from "@/components/ui";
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
    title: t("Getting started · Tibeb Passport", "ለመጀመር · ጥበብ ፓስፖርት"),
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
            "Read the maker’s story. The checks below it tell you whether the cooperative vouched for the scarf.",
            "የሠሪውን ታሪክ ያንብቡ። ከታሪኩ በታች ያሉት ማረጋገጫዎች ማኅበሩ ለሻርፑ መመስከሩን ያሳያሉ።",
          )
        : sample
          ? t(
              "You can read the story now. The scarf’s registration has not been confirmed yet.",
              "ታሪኩን አሁን ማንበብ ይችላሉ። የሻርፑ ምዝገባ ገና አልተረጋገጠም።",
            )
          : t(
              "The passport is unavailable right now. You can still read the maker’s story in the shop.",
              "ፓስፖርቱ አሁን አይገኝም። የሠሪውን ታሪክ በገበያው ማንበብ ይችላሉ።",
            ),
      action: sample
        ? t("Open the scarf passport", "የሻርፑን ፓስፖርት ክፈት")
        : t("Read the sample story", "የናሙናውን ታሪክ አንብብ"),
      href: sample?.href ?? shop,
    },
    {
      title: t("Try a purchase", "ግዢን ይሞክሩ"),
      text:
        sample?.recorded && sample.listed
          ? t(
              "Open the scarf in the shop. If it is still for sale, you can pay with the practice wallet provided at checkout. A wallet is where the buyer keeps the passport.",
              "ሻርፑን በገበያው ይክፈቱ። ገና ካልተሸጠ በክፍያ ገጹ ላይ በተዘጋጀው የሙከራ ቦርሳ መክፈል ይችላሉ። ቦርሳው ገዢው ፓስፖርቱን የሚያስቀምጥበት ነው።",
            )
          : t(
              "This scarf is not ready to buy. You can still see its price, materials and the time it took to make.",
              "ሻርፑ ለግዢ ዝግጁ አይደለም። ዋጋውን፣ ጥሬ ዕቃዎቹንና ለመሥራት የወሰደውን ጊዜ ማየት ይችላሉ።",
            ),
      action: t("View scarf in shop", "ሻርፑን በገበያው ተመልከት"),
      href: shop + "?mode=demo",
    },
    {
      title: t("Find the passport after a purchase", "ከግዢ በኋላ ፓስፖርቱን ያግኙ"),
      text: buyer
        ? t(
            "Follow the link on your receipt to see what you bought. You can also see which passports the shared practice buyer holds.",
            "የገዙትን ለማየት በደረሰኝዎ ያለውን አገናኝ ይክፈቱ። የጋራ የሙከራ ገዢውን ፓስፖርቶችም ማየት ይችላሉ።",
          )
        : t(
            "Follow the link on your receipt. You can also open My Passports and connect the wallet you paid with.",
            "በደረሰኝዎ ያለውን አገናኝ ይክፈቱ። «ፓስፖርቶቼ» የሚለውን ከፍተው የከፈሉበትን ቦርሳ ማገናኘትም ይችላሉ።",
          ),
      action: buyer
        ? t("See the practice buyer’s passports", "የሙከራ ገዢውን ፓስፖርቶች ተመልከት")
        : t("passports"),
      href: buyer ? "/me?wallet=" + buyer : "/me",
    },
  ];
  return (
    <main className="demo-guide">
      <header className="demo-intro">
        <div>
          <div className="actions">
            <SampleDataBadge locale={locale} />
          </div>
          <h1>{t("Try a scarf passport", "የሻርፕ ፓስፖርት ይሞክሩ")}</h1>
          <p>
            {t(
              "Start with a sample scarf. You can read its story without signing in. Purchases here use practice money.",
              "ከናሙናው ሻርፕ ይጀምሩ። ታሪኩን ያለ መግቢያ መለያ ማንበብ ይችላሉ። እዚህ ለግዢ የሚውለው የሙከራ ገንዘብ ነው።",
            )}
          </p>
          <LinkButton variant="secondary" href="/film">
            {t("Watch the film", "ፊልሙን ይመልከቱ")}
          </LinkButton>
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
          <h2>{t("Have a tag?", "መለያ አለዎት?")}</h2>
          <p>
            {t(
              "Scan its square code with your camera to open that craft’s passport.",
              "የዕቃውን ፓስፖርት ለመክፈት በመለያው ላይ ያለውን ካሬ ኮድ በካሜራዎ ይቃኙ።",
            )}
          </p>
        </div>
        <LinkButton href="/scan" variant="secondary">
          {t("Scan a tag", "መለያ ቃኝ")}
        </LinkButton>
      </section>
      {forged && (
        <section className="demo-register">
          <div>
            <h2>{t("Compare a lookalike scarf", "ተመሳሳይ ሻርፕ ያነጻጽሩ")}</h2>
            <p>
              {forged.recorded
                ? t(
                    "This example comes from a group Tibeb has not verified. Look at the cooperative check on its passport.",
                    "ይህ ምሳሌ ጥበብ ካላረጋገጠው ቡድን የመጣ ነው። በፓስፖርቱ ላይ የማኅበሩን ማረጋገጫ ይመልከቱ።",
                  )
                : t(
                    "This second example is waiting for registration. Its passport shows what can be checked today.",
                    "ይህ ሁለተኛ ምሳሌ ምዝገባውን ይጠብቃል። ዛሬ ምን መረጋገጥ እንደሚችል ፓስፖርቱ ያሳያል።",
                  )}
            </p>
          </div>
          <LinkButton href={forged.href} variant="secondary">
            {t("See the lookalike passport", "የሚመሳሰለውን ፓስፖርት ተመልከት")}
          </LinkButton>
        </section>
      )}
      <section className="demo-register">
        <div>
          <h2>
            {t("Register a craft for your cooperative", "ለማኅበርዎ የእጅ ሥራ ይመዝግቡ")}
          </h2>
          <p>
            {readOnly
              ? t(
                  "New registrations are closed here. You can still explore the sample scarf.",
                  "እዚህ አዲስ ምዝገባ ተዘግቷል። የናሙናውን ሻርፕ መመልከት ይችላሉ።",
                )
              : t(
                  "With the maker’s permission, add their story and a photo. Once the craft is registered, you can print its tag.",
                  "በሠሪው ፈቃድ ታሪኩንና ፎቶ ይጨምሩ። የእጅ ሥራው ሲመዘገብ መለያውን ማተም ይችላሉ።",
                )}
          </p>
        </div>
        {readOnly ? (
          <LinkButton href={sample?.href ?? shop} variant="secondary">
            {t("Explore the sample scarf", "የናሙናውን ሻርፕ ይመልከቱ")}
          </LinkButton>
        ) : (
          <LinkButton href="/coop/items/new" variant="secondary">
            {t("Register a craft", "የእጅ ሥራ መዝግብ")}
          </LinkButton>
        )}
      </section>
    </main>
  );
}
