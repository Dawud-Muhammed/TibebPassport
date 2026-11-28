"use client";

import { useEffect, useRef, useState } from "react";
import { DocumentImage } from "@/components/document-image";
import { translator, type Locale } from "@/lib/i18n";

const collections = [
  {
    category: "textile",
    name: ["Textiles", "ጨርቃ ጨርቅ"],
    image: "textile",
    width: 398,
    height: 388,
  },
  {
    category: "pottery",
    name: ["Pottery", "ሸክላ"],
    image: "clay",
    width: 386,
    height: 470,
  },
  {
    category: "basket",
    name: ["Baskets", "ቅርጫት"],
    image: "basket",
    width: 570,
    height: 593,
  },
  {
    category: "wood",
    name: ["Woodwork", "እንጨት"],
    image: "wood",
    width: 398,
    height: 319,
  },
] as const;

export function CraftShelf({ locale }: { locale: Locale }) {
  const { t } = translator(locale);
  const track = useRef<HTMLUListElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });

  useEffect(() => {
    const list = track.current;
    if (!list) return;
    function update() {
      if (!list) return;
      const start = list.scrollLeft <= 2;
      const end = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
      setEdge((prev) =>
        prev.start === start && prev.end === end ? prev : { start, end },
      );
    }
    const size = new ResizeObserver(update);
    size.observe(list);
    list.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      size.disconnect();
      list.removeEventListener("scroll", update);
    };
  }, []);

  function move(direction: number) {
    const list = track.current;
    if (!list || list.children.length < 2) return;
    const distance =
      list.children[1]!.getBoundingClientRect().left -
      list.children[0]!.getBoundingClientRect().left;
    list.scrollBy({
      left: direction * distance,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }

  return (
    <section className="craft-shelf" aria-labelledby="craft-shelf-title">
      <div className="shelf-heading">
        <h2 id="craft-shelf-title">{t("Shop by craft", "በዕደ ጥበብ ይምረጡ")}</h2>
        <div className="shelf-arrows">
          <button
            type="button"
            aria-controls="craft-collections"
            aria-label={t("Previous crafts", "ቀዳሚ የእጅ ሥራዎች")}
            disabled={edge.start}
            onClick={() => move(-1)}
          >
            ←
          </button>
          <button
            type="button"
            aria-controls="craft-collections"
            aria-label={t("Next crafts", "ቀጣይ የእጅ ሥራዎች")}
            disabled={edge.end}
            onClick={() => move(1)}
          >
            →
          </button>
        </div>
      </div>
      <ul className="shelf-track" id="craft-collections" ref={track}>
        {collections.map((c) => (
          <li key={c.category}>
            <a href={"/shop?category=" + c.category}>
              <div className={"shelf-window shelf-" + c.category}>
                <DocumentImage
                  src={"/crafts/" + c.image + ".webp"}
                  width={c.width}
                  height={c.height}
                  alt=""
                />
              </div>
              <span className="shelf-caption">
                {t(c.name[0], c.name[1])} <span aria-hidden="true">↗</span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
