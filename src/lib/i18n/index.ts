export type Locale = "en" | "am";
export const localeCookie = "tibeb-locale";
export const honestClaims = {
  en: "This record proves who vouched for this scarf. It does not prove the physical item cannot be copied.",
  am: "ይህ መዝገብ ለዚህ ሻርፕ ማን ምስክርነት እንደሰጠ ያረጋግጣል። ቁሱ ሊቀዳ እንደማይችል ግን አያረጋግጥም።",
} satisfies Record<Locale, string>;

const en = {
  scan: "Scan a tag", shop: "Shop", cooperative: "For makers", how: "How it works",
  passports: "My Passports", about: "About", home: "Tibeb Passport home",
  navigation: "Main navigation", quickNavigation: "Quick navigation", footerNavigation: "More pages",
  skip: "Skip to content", language: "Language", claim: honestClaims.en,
  description: "Meet the makers of Ethiopian handmade crafts and check who vouched for their work.",
};
export type MessageKey = keyof typeof en;
const am: Record<MessageKey, string> = {
  scan: "መለያ ቃኝ", shop: "ገበያ", cooperative: "ለእጅ ሥራ ባለሙያዎች", how: "አሠራሩ",
  passports: "ፓስፖርቶቼ", about: "ስለ ጥበብ", home: "የጥበብ ፓስፖርት መነሻ",
  navigation: "ዋና ዳሰሳ", quickNavigation: "ፈጣን ዳሰሳ", footerNavigation: "ተጨማሪ ገጾች",
  skip: "ወደ ይዘቱ ይሂዱ", language: "ቋንቋ", claim: honestClaims.am,
  description: "የኢትዮጵያ የእጅ ሥራ ባለሙያዎችን ይወቁ፤ ለሥራቸው ማን ምስክርነት እንደሰጠ ያረጋግጡ።",
};
export const dictionaries = { en, am };
export function parseLocale(value: string | undefined): Locale {
  return value === "am" ? "am" : "en";
}

export function translator(locale: Locale) {
  function t(key: MessageKey): string;
  function t(english: string, amharic: string): string;
  function t(english: string, amharic?: string) {
    if (amharic === undefined) return dictionaries[locale][english as MessageKey];
    return locale === "am" ? amharic : english;
  }
  return { locale, t };
}
