import { cropLabels } from "./crop-names";

export const appLocales = [
  "en",
  "hi",
  "mr",
  "kn",
  "ta",
  "te",
  "ml",
  "gu",
  "bn",
  "pa",
  "or",
  "as",
  "ne",
  "ur",
  "kok",
  "mni",
  "lus",
] as const;

export type AppLocale = (typeof appLocales)[number];

/** Official or main working language of each state and union territory. */
const STATE_LANGUAGE: Record<string, AppLocale> = {
  "Andhra Pradesh": "te",
  "Arunachal Pradesh": "en",
  Assam: "as",
  Bihar: "hi",
  Chhattisgarh: "hi",
  Goa: "kok",
  Gujarat: "gu",
  Haryana: "hi",
  "Himachal Pradesh": "hi",
  Jharkhand: "hi",
  Karnataka: "kn",
  Kerala: "ml",
  "Madhya Pradesh": "hi",
  Maharashtra: "mr",
  Manipur: "mni",
  Meghalaya: "en",
  Mizoram: "lus",
  Nagaland: "en",
  Odisha: "or",
  Punjab: "pa",
  Rajasthan: "hi",
  Sikkim: "ne",
  "Tamil Nadu": "ta",
  Telangana: "te",
  Tripura: "bn",
  "Uttar Pradesh": "hi",
  Uttarakhand: "hi",
  "West Bengal": "bn",
  "Andaman and Nicobar Islands": "hi",
  Chandigarh: "hi",
  "Dadra and Nagar Haveli and Daman and Diu": "gu",
  Delhi: "hi",
  "Jammu and Kashmir": "ur",
  Ladakh: "hi",
  Lakshadweep: "ml",
  Puducherry: "ta",
};

export const localeLabel: Record<AppLocale, string> = {
  en: "English",
  hi: "हिन्दी",
  mr: "मराठी",
  kn: "ಕನ್ನಡ",
  ta: "தமிழ்",
  te: "తెలుగు",
  ml: "മലയാളം",
  gu: "ગુજરાતી",
  bn: "বাংলা",
  pa: "ਪੰਜਾਬੀ",
  or: "ଓଡ଼ିଆ",
  as: "অসমীয়া",
  ne: "नेपाली",
  ur: "اردو",
  kok: "कोंकणी",
  mni: "মৈতৈলোন্",
  lus: "Mizo",
};

/** Catalog local-name language, when the crop list has one. Hindi uses nameHi. */
export const cropLanguage: Partial<Record<AppLocale, string>> = {
  mr: "Marathi",
  kn: "Kannada",
  ta: "Tamil",
  te: "Telugu",
  ml: "Malayalam",
  gu: "Gujarati",
  bn: "Bengali",
  pa: "Punjabi",
  or: "Odia",
  as: "Assamese",
  ne: "Nepali",
  ur: "Urdu",
  kok: "Konkani",
  mni: "Manipuri",
  lus: "Mizo",
};

const unitWords: Record<AppLocale, Record<"kg" | "quintal" | "tonne" | "piece", string>> = {
  en: { kg: "kg", quintal: "quintal", tonne: "tonne", piece: "piece" },
  hi: { kg: "किग्रा", quintal: "क्विंटल", tonne: "टन", piece: "नग" },
  mr: { kg: "किग्रॅ", quintal: "क्विंटल", tonne: "टन", piece: "नग" },
  kn: { kg: "ಕೆ.ಜಿ.", quintal: "ಕ್ವಿಂಟಾಲ್", tonne: "ಟನ್", piece: "ಸಂಖ್ಯೆ" },
  ta: { kg: "கிலோ", quintal: "குவிண்டால்", tonne: "டன்", piece: "எண்ணிக்கை" },
  te: { kg: "కిలో", quintal: "క్వింటాల్", tonne: "టన్ను", piece: "సంఖ్య" },
  ml: { kg: "കി.ഗ്രാം", quintal: "ക്വിന്റൽ", tonne: "ടൺ", piece: "എണ്ണം" },
  gu: { kg: "કિલો", quintal: "ક્વિન્ટલ", tonne: "ટન", piece: "નંગ" },
  bn: { kg: "কেজি", quintal: "কুইন্টাল", tonne: "টন", piece: "পিস" },
  pa: { kg: "ਕਿਲੋ", quintal: "ਕੁਇੰਟਲ", tonne: "ਟਨ", piece: "ਗਿਣਤੀ" },
  or: { kg: "କିଲୋ", quintal: "କ୍ୱିଣ୍ଟାଲ", tonne: "ଟନ୍", piece: "ସଂଖ୍ୟା" },
  as: { kg: "কিলো", quintal: "কুইণ্টাল", tonne: "টন", piece: "টা" },
  ne: { kg: "केजी", quintal: "क्विन्टल", tonne: "टन", piece: "गोटा" },
  ur: { kg: "کلو", quintal: "کوئنٹل", tonne: "ٹن", piece: "عدد" },
  kok: { kg: "किलो", quintal: "क्विंटल", tonne: "टन", piece: "नग" },
  mni: { kg: "কিলো", quintal: "কুইন্টাল", tonne: "টন", piece: "মশীং" },
  lus: { kg: "kg", quintal: "quintal", tonne: "tonne", piece: "number" },
};

export function isAppLocale(value: string | null | undefined): value is AppLocale {
  return !!value && (appLocales as readonly string[]).includes(value);
}

export function languageForState(state: string | null | undefined): AppLocale {
  if (!state) return "en";
  return STATE_LANGUAGE[state] ?? "en";
}

/** The place language, plus English when the place language is not already English. */
export function offeredLocales(state: string | null | undefined): AppLocale[] {
  const place = languageForState(state);
  return place === "en" ? ["en"] : [place, "en"];
}

export function localeFromPlace(
  state: string | null | undefined,
  stored: string | null | undefined,
  userChose: boolean,
): { locale: AppLocale; offered: AppLocale[] } {
  const offered = offeredLocales(state);
  if (userChose && isAppLocale(stored) && offered.includes(stored)) {
    return { locale: stored, offered };
  }
  return { locale: languageForState(state), offered };
}

export function intlTag(locale: AppLocale): string {
  if (locale === "kok") return "kok-IN";
  if (locale === "mni") return "mni-IN";
  if (locale === "lus") return "lus-IN";
  return `${locale}-IN`;
}

export function unitLabel(unit: "kg" | "quintal" | "tonne" | "piece", locale: AppLocale): string {
  return unitWords[locale][unit];
}

export function cropName(
  locale: AppLocale,
  item: { slug?: string; nameEn: string; nameHi: string; localNames?: { language: string; label: string }[] },
): string {
  if (locale === "en") return item.nameEn;
  if (locale === "hi") return item.nameHi;
  const listed = item.slug ? cropLabels[item.slug]?.[locale] : undefined;
  if (listed) return listed;
  const language = cropLanguage[locale];
  const local = language ? item.localNames?.find((name) => name.language === language)?.label : undefined;
  return local || item.nameEn;
}
