import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { parse, type Font } from "opentype.js";
import QRCode from "qrcode";
import { motifPaths, weave } from "@/components/tibeb-band";
import { honestClaims, type Locale } from "@/lib/i18n";

export type TagData = {
  address: string;
  title: string;
  url: string;
  seed: string;
  sample: boolean;
  locale: Locale;
};
let fonts: Promise<readonly [Font, Font]> | undefined;

function loadFonts() {
  fonts ??= Promise.all([
    readFile(join(process.cwd(), "src/app/fonts/bricolage-og.woff")),
    readFile(join(process.cwd(), "src/app/fonts/ethiopic-og.woff")),
  ]).then(
    ([a, b]) =>
      [
        parse(Uint8Array.from(a).buffer),
        parse(Uint8Array.from(b).buffer),
      ] as const,
  );
  return fonts;
}

function xml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function qr(url: string) {
  const modules = QRCode.create(url, { errorCorrectionLevel: "M" }).modules;
  const n = modules.size;
  const segments = [];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!modules.get(y, x)) continue;
      const start = x;
      while (x + 1 < n && modules.get(y, x + 1)) x++;
      const length = x - start + 1;
      segments.push(`M${start + 4} ${y + 4}h${length}v1h-${length}z`);
    }
  }
  return `<svg x="70" y="190" width="360" height="360" viewBox="0 0 ${n + 8} ${n + 8}"><rect width="100%" height="100%" fill="#fff"/><path d="${segments.join("")}" fill="#16140f"/></svg>`;
}

export async function hangTagSvg(data: TagData) {
  const [latin, ethiopic] = await loadFonts();
  const runs = (text: string) =>
    Array.from(
      text.matchAll(/[\u1200-\u139f]+|[^\u1200-\u139f]+/gu),
      ([run]) =>
        [run, /[\u1200-\u139f]/u.test(run) ? ethiopic : latin] as const,
    );
  const width = (text: string, size: number) =>
    runs(text).reduce(
      (sum, [run, font]) => sum + font.getAdvanceWidth(run, size),
      0,
    );
  function line(
    text: string,
    baseline: number,
    size: number,
    fill = "#16140f",
  ) {
    const parts = runs(text);
    let x = (500 - width(text, size)) / 2;
    const paths = parts.map(([run, font]) => {
      const d = font.getPath(run, x, baseline, size).toPathData(1);
      x += font.getAdvanceWidth(run, size);
      return d;
    });
    return `<path aria-label="${xml(text)}" fill="${fill}" d="${paths.join("")}"/>`;
  }
  function wrap(text: string, size: number, maxWidth: number) {
    const lines: string[] = [];
    for (const word of text.split(/\s+/u)) {
      const last = lines.length - 1;
      if (last >= 0 && width(lines[last] + " " + word, size) <= maxWidth)
        lines[last] += " " + word;
      else lines.push(word);
    }
    return lines;
  }
  const tiles = weave(data.seed);
  const border = tiles
    .map(
      ({ motif, dye }, i) =>
        `<path d="${motifPaths[motif]}" fill="${dye}" fill-rule="evenodd" transform="translate(${16 * i} 0)"/>`,
    )
    .join("");
  const am = data.locale === "am";
  const claim = honestClaims[data.locale];
  const titleLines = wrap(data.title, 34, 440);
  let title = titleLines.slice(0, 2);
  if (titleLines.length > 2) title = [title[0]!, title[1]! + "…"];
  const titlePaths = title
    .map((row, i) =>
      line(
        row,
        130 + i * 39,
        Math.min(34, (440 * 34) / Math.max(1, width(row, 34))),
      ),
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="90mm" viewBox="0 0 500 900" role="img" aria-labelledby="name desc">
<title id="name">${xml(data.title)} · Tibeb Passport</title><desc id="desc">${xml(claim)} ${xml(data.url)}</desc>
<defs><pattern id="weave" width="192" height="24" patternUnits="userSpaceOnUse" viewBox="0 0 128 16">${border}</pattern></defs>
<rect x="1" y="1" width="498" height="898" rx="4" fill="#f4eee2" stroke="#16140f" stroke-width="2"/>
<rect x="3" y="4" width="494" height="24" fill="url(#weave)"/>
${line("Tibeb Passport · ጥበብ", 72, 30, "#1e2a55")}${titlePaths}
${qr(data.url)}
${line(data.address.slice(0, 7) + "…" + data.address.slice(-7), 588, 27)}
${line(am ? "ኮዱን ቃኝተው ታሪኩን ያንብቡ" : "Scan to meet the maker", 627, 26, "#1e2a55")}
<path d="M34 656H466" stroke="#16140f" stroke-width="2"/>
${wrap(claim, 24, 432)
  .map((row, i) => line(row, 700 + i * 32, 24))
  .join("")}
${data.sample ? line(am ? "ናሙና · የሙከራ ፓስፖርት" : "Sample data · Practice passport", 845, 22, "#873023") : line(am ? "የሙከራ ፓስፖርት" : "Practice passport", 845, 22, "#1e2a55")}
<rect x="3" y="871" width="494" height="24" fill="url(#weave)"/>
</svg>`;
}
