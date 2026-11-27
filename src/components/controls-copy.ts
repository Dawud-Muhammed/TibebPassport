export type ControlLocale = "en" | "am";

const en = {
  verified: "Verified",
  warning: "Check needed",
  failed: "Unverified",
  "sample-data": "Sample data",
  network: "Solana Devnet · test money",
  copy: "Copy",
  copied: "Copied",
  copyFailed: "Select the text to copy it.",
  address: "Address",
  explorer: "Open in Explorer",
  proof: "Show proof",
  close: "Close",
};

export const controlsCopy: Record<ControlLocale, typeof en> = {
  en,
  am: {
    verified: "ተረጋግጧል",
    warning: "ማጣራት ያስፈልጋል",
    failed: "አልተረጋገጠም",
    "sample-data": "የናሙና መረጃ",
    network: "ሶላና ዴቭኔት · የሙከራ ገንዘብ",
    copy: "ቅዳ",
    copied: "ተቀድቷል",
    copyFailed: "ለመቅዳት ጽሑፉን ይምረጡ።",
    address: "አድራሻ",
    explorer: "በኤክስፕሎረር ክፈት",
    proof: "ማስረጃውን አሳይ",
    close: "ዝጋ",
  },
};
