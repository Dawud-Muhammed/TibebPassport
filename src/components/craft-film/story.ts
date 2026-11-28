import type { Locale } from "@/lib/i18n";

export const fps = 24;
export const chapterFrames = 4 * fps;
export const duration = 3 * chapterFrames;

export const chapters = {
  en: [
    {
      title: "The weave",
      line: "A maker turns cotton thread into a handwoven scarf.",
    },
    {
      title: "The tag",
      line: "The cooperative vouches for the maker’s story and attaches a scannable tag.",
    },
    {
      title: "The passport",
      line: "Scan the tag to read the story and see which cooperative vouched for it.",
    },
  ],
  am: [
    { title: "ሽመናው", line: "ባለሙያው የጥጥ ክርን በእጅ በመሸመን ሻርፕ ይሠራል።" },
    { title: "መለያው", line: "ማኅበሩ የባለሙያውን ታሪክ አረጋግጦ ሊቃኝ የሚችል መለያ ያያይዛል።" },
    { title: "ፓስፖርቱ", line: "ታሪኩን ለማንበብና ያረጋገጠውን ማኅበር ለማየት መለያውን ይቃኙ።" },
  ],
} as const satisfies Record<Locale, readonly { title: string; line: string }[]>;
