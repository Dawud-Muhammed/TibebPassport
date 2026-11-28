import type { Cooperative, CraftItem, Maker } from "../src/lib/domain/types";

export const sampleItemId = "entoto-cotton-netela";
export const sampleMaker: Maker = {
  id: "alem",
  firstName: { en: "Alem", am: "ዓለም" },
  region: { en: "Addis Ababa", am: "አዲስ አበባ" },
  practiceYears: 14,
  sampleData: true,
};

export const sampleCooperativeName = { en: "Entoto Weavers Cooperative (Sample)", am: "የእንጦጦ ሸማኔዎች ማኅበር (ናሙና)" };

// The registry binds this sample identity to the actual Devnet cooperative key at seed time.
export function sampleCooperative(wallet: string): Cooperative {
  return {
    id: "entoto-weavers",
    name: sampleCooperativeName,
    region: sampleMaker.region,
    wallet,
    status: "verified",
    verifiedSince: "2026-11-27T00:00:00.000Z",
    verifiedBy: "Tibeb",
    sampleData: true,
  };
}

// Frozen sample narrative. A different story needs a new passport.
export const sampleStory = {
  en: "My aunt taught me to listen to the loom before she taught me to work it. Two soft knocks meant the cotton was sitting evenly. I still begin each scarf by stretching a plain thread across the frame and checking it with my fingertips. For this netela I left most of the cloth the colour of the cotton. At each end I worked a narrow tilet border in madder and indigo, counting the threads back toward the middle so the diamonds would meet. The last thing I did was twist the fringe by hand. I like the small differences between the two ends. They remind me of the mornings I spent beside my aunt.",
  am: "አክስቴ ሽመናን ከማስተማሯ በፊት የመወርወሪያውን ድምፅ ማዳመጥ አስተማረችኝ። ሁለት ለስላሳ ድምፆች ስሰማ የጥጡ ክር እኩል መቀመጡን አውቅ ነበር። ዛሬም አዲስ ሻርፕ ስጀምር መጀመሪያ ተራ ክር በመቀመጫው ላይ ዘርግቼ በጣቶቼ ጫፍ እፈትሸዋለሁ። ይህችን ነጠላ ስሠራ አብዛኛውን ጨርቅ በጥጡ ተፈጥሯዊ ቀለም ተውኩት። በሁለቱም ጫፎች በቀይ እና በጥቁር ሰማያዊ ክር ጠባብ ጥለት ሠራሁ። የጥለቱ ቅርጾች በመሀል እንዲገጥሙ እያንዳንዱን ክር ከጫፉ ወደ መሀል በጥንቃቄ ቆጠርኩ። አንዳንድ ቀን ሥራውን አቁሜ ብርሃኑ ሲሻሻል እንደገና እመለስ ነበር። በመጨረሻ የቀሩትን ክሮች በእጄ ጠመዝኩ። ሁለቱ ጫፎች ትንሽ ይለያያሉ። ይህ ልዩነት ደስ ይለኛል። ጨርቁን ስዘረጋ በየቀኑ እጄ የሠራውን ሥራ እንደገና አያለሁ። ከአክስቴ አጠገብ ተቀምጬ ሥራዋን በዝምታ እመለከት የነበረባቸውን ጥዋቶች ሁሉ ያስታውሰኛል።",
};

export const sampleItem: CraftItem = {
  id: sampleItemId,
  makerId: sampleMaker.id,
  cooperativeId: "entoto-weavers",
  title: { en: "Entoto cotton netela", am: "የእንጦጦ ጥጥ ነጠላ" },
  craft: { en: "Handwoven scarf", am: "በእጅ የተሠራ ነጠላ" },
  materials: {
    en: "Cotton, madder and indigo threads",
    am: "ጥጥ፣ ቀይና ጥቁር ሰማያዊ ክሮች",
  },
  hoursToMake: 18,
  priceEtb: 1200,
  image: "/demo/scarf.svg",
  story: sampleStory,
  consent: { granted: true, at: "2026-11-27T00:00:00.000Z" },
  listed: false,
  sampleData: true,
};
