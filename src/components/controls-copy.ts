export type ControlLocale = "en" | "am";

const en = {
  verified: "Verified",
  warning: "Check needed",
  failed: "Unverified",
  "sample-data": "Sample data",
  network: "Practice money only",
  copy: "Copy",
  copied: "Copied",
  copyFailed: "Select the text to copy it.",
  address: "Address",
  explorer: "View public record",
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
    network: "የሙከራ ገንዘብ ብቻ",
    copy: "ቅዳ",
    copied: "ተቀድቷል",
    copyFailed: "ለመቅዳት ጽሑፉን ይምረጡ።",
    address: "አድራሻ",
    explorer: "የሕዝብ መዝገቡን ይመልከቱ",
    proof: "ማስረጃውን አሳይ",
    close: "ዝጋ",
  },
};
