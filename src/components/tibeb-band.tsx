import { useId } from "react";

export const motifPaths = {
  diamond: "M1 8 8 1l7 7-7 7z M5 8l3 3 3-3-3-3z",
  zigzag:
    "M0 5h2V3h2V1h2v2h2v2h2v2h2V5h2V3h2v6h-2v2h-2v2h-2v-2H8V9H6V7H4v2H2v2H0z",
  steps: "M0 14v-3h2V8h2V5h2V2h4v3h2v3h2v3h2v3z",
  crosses:
    "M0 4h2v2h2V4h2v2H4v2h2v2H4V8H2v2H0V8h2V6H0z M8 6h2v2h2V6h2v2h-2v2h2v2h-2v-2h-2v2H8v-2h2V8H8z",
} as const;
const motifNames = ["diamond", "zigzag", "steps", "crosses"] as const;
const dyes = ["#1E2A55", "#B23A2B", "#D69A1F", "#2F6B4F"] as const;
const heights = { hairline: 6, edge: 16, tag: 28 } as const;
type Size = keyof typeof heights;

export function weave(seed: string) {
  // A small integer hash spreads changes anywhere in the story digest across the band.
  let state = 2166136261;
  for (const c of seed.toLowerCase())
    state = Math.imul(state ^ c.charCodeAt(0), 16777619);
  function next() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state >>> 24;
  }
  return Array.from({ length: 8 }, () => ({
    motif: motifNames[next() % 4]!,
    dye: dyes[next() % 4]!,
  }));
}

export function TibebBand({
  seed,
  size = "edge",
  className,
}: {
  seed: string;
  size?: Size;
  className?: string;
}) {
  const tiles = weave(seed);
  const id = `weave-${useId().replace(/[^\w-]/g, "")}`;
  const height = heights[size];
  const scale = height / 20;
  return (
    <svg
      className={className}
      width="100%"
      height={height}
      aria-hidden="true"
      focusable="false"
      display="block"
    >
      <defs>
        <pattern
          id={id}
          width={128 * scale}
          height={height}
          patternUnits="userSpaceOnUse"
          viewBox="0 0 128 20"
        >
          <rect width="128" height="20" fill="#F4EEE2" />
          <path d="M0 .6h128M0 19.4h128" stroke="#1E2A55" strokeWidth="1.2" />
          {tiles.map(({ motif, dye }, i) => (
            <path
              key={i}
              d={motifPaths[motif]}
              fillRule="evenodd"
              fill={dye}
              transform={`translate(${16 * i} 2)`}
            />
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
