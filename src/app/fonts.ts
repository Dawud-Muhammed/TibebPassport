import localFont from "next/font/local";
import "./fonts/ethiopic.css";

const display = localFont({
  src: "./fonts/bricolage-grotesque.woff2",
  variable: "--font-bricolage",
  weight: "500 800",
  display: "swap",
});
const body = localFont({
  src: "./fonts/hanken-grotesk.woff2",
  variable: "--font-hanken",
  weight: "500 900",
  display: "swap",
});
const mono = localFont({
  src: "./fonts/jetbrains-mono.woff2",
  variable: "--font-jetbrains",
  weight: "500 800",
  display: "swap",
  preload: false,
});
// The full face remains available for every original Ethiopic glyph and user-entered text.
const ethiopic = localFont({
  src: "./fonts/noto-sans-ethiopic.woff2",
  variable: "--font-ethiopic-full",
  weight: "500 900",
  display: "swap",
  preload: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0020,U+00A0,U+030E,U+1200-139F,U+2D80-2DDF,U+AB00-AB2F,U+1E7E0-1E7FF",
    },
  ],
});
const ethiopicShell = localFont({
  src: "./fonts/noto-sans-ethiopic-shell.woff2",
  variable: "--font-ethiopic",
  weight: "500 900",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  fallback: ["var(--font-ethiopic-full)"],
  declarations: [{ prop: "unicode-range", value: "U+0020,U+1200-139F" }],
});

const editorial = localFont({
  src: "./fonts/playfair-italic.woff2",
  variable: "--font-editorial",
  weight: "700",
  style: "italic",
  display: "swap",
  preload: false,
});

export const fontVariables = [
  display.variable,
  editorial.variable,
  body.variable,
  mono.variable,
  ethiopic.variable,
  ethiopicShell.variable,
].join(" ");
