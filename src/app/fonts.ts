import localFont from "next/font/local";

const display = localFont({
  src: "./fonts/bricolage-grotesque.woff2", variable: "--font-bricolage", weight: "500 800", display: "swap",
});
const body = localFont({
  src: "./fonts/hanken-grotesk.woff2", variable: "--font-hanken", weight: "500 900", display: "swap",
});
const mono = localFont({
  src: "./fonts/jetbrains-mono.woff2", variable: "--font-jetbrains", weight: "500 800", display: "swap", preload: false,
});
const ethiopic = localFont({
  src: "./fonts/noto-sans-ethiopic.woff2", variable: "--font-ethiopic", weight: "500 900", display: "swap", preload: false,
});

export const fontVariables = [display.variable, body.variable, mono.variable, ethiopic.variable].join(" ");
