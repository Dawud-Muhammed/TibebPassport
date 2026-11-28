"use client";

import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { DocumentImage } from "@/components/document-image";
import { translator, type Locale } from "@/lib/i18n";
import "./exhibit.css";

const Turntable = lazy(() => import("./turntable"));
const subscribeToHydration = () => () => {};
const interactive = () => true;
const stillOnly = () => false;

export function CraftExhibit({ locale }: { locale: Locale }) {
  const { t } = translator(locale);
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    interactive,
    stillOnly,
  );
  const [view, setView] = useState<
    "picture" | "loading" | "model" | "unavailable"
  >("picture");
  const active = view === "loading" || view === "model";
  const showModel = useCallback(() => setView("model"), []);
  const showFallback = useCallback(() => setView("unavailable"), []);

  return (
    <section
      className="craft-exhibit"
      id="pottery"
      aria-labelledby="exhibit-name"
    >
      <div className="craft-exhibit-copy">
        <h2 id="exhibit-name">{t("The jebena.", "ጀበና።")}</h2>
        <p>
          {t(
            "A rounded clay pot with a narrow neck and a curved handle. Turn the model to see the patterns that circle its body.",
            "ጀበና ክብ አካል፣ ጠባብ አንገትና የተጠማዘዘ እጀታ ያለው የሸክላ የቡና ዕቃ ነው። በዙሪያው ያሉትን ጌጦች ለማየት ሞዴሉን ያዙሩ።",
          )}
        </p>
        <button
          type="button"
          className="exhibit-toggle"
          disabled={!hydrated}
          aria-expanded={active}
          aria-controls="jebena-display"
          onClick={() => setView(active ? "picture" : "loading")}
        >
          {active
            ? t("Show still image", "ምስሉን አሳይ")
            : t("Turn the pot in 3D", "ጀበናውን በሦስት አቅጣጫ አዙር")}
          <span aria-hidden="true">{active ? "↙" : "↗"}</span>
        </button>
        <p role="status" className="exhibit-status">
          {view === "unavailable"
            ? t(
                "The interactive view could not open. You can still see the pot here.",
                "ተንቀሳቃሹ ምስል ሊከፈት አልቻለም። የጀበናውን ምስል እዚህ ማየት ይችላሉ።",
              )
            : view === "loading"
              ? t("Opening the model…", "ሞዴሉን በመክፈት ላይ…")
              : null}
        </p>
      </div>
      <div className="exhibit-display" id="jebena-display">
        <div className="exhibit-picture" hidden={view === "model"}>
          <DocumentImage
            src="/crafts/clay.webp"
            width={386}
            height={470}
            alt={t(
              "Dark clay jebena with a long spout and a loop handle",
              "ረጅም አፍና የተጠማዘዘ እጀታ ያለው ጥቁር የሸክላ ጀበና",
            )}
          />
        </div>
        {active && (
          <ExhibitBoundary onError={showFallback}>
            <Suspense fallback={null}>
              <Turntable
                locale={locale}
                onReady={showModel}
                onFailure={showFallback}
              />
            </Suspense>
          </ExhibitBoundary>
        )}
      </div>
    </section>
  );
}

// A failed optional chunk should leave the rest of the storefront usable.
class ExhibitBoundary extends Component<
  { children: ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
