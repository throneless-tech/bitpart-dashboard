export const SOURCE_LOCALE = "en";

export const PSEUDO_LOCALE = "ar-XB";

export const SHIPPED_LOCALES = [
  "en",
  "es",
  "fr",
  "pt-BR",
  "ar",
  "sr-Cyrl",
  "sr-Latn",
  "my",
];

const RTL = ["ar", "fa", "he", "ur", "ps", "ku-arab", "yi", "dv"];

export const isPseudoEnabled = (env = { NODE_ENV: process.env.NODE_ENV }) =>
  env.NODE_ENV !== "production";

export const availableLocales = (env = { NODE_ENV: process.env.NODE_ENV }) =>
  isPseudoEnabled(env) ? [...SHIPPED_LOCALES, PSEUDO_LOCALE] : SHIPPED_LOCALES;

export const localeDir = (locale) => {
  const lower = String(locale ?? "").toLowerCase();
  return RTL.some((code) => lower === code || lower.startsWith(`${code}-`))
    ? "rtl"
    : "ltr";
};

export const LOCALE_NAMES = {
  en: "English",
  es: "Español",
  fr: "Français",
  "pt-BR": "Português (Brasil)",
  ar: "العربية",
  "sr-Cyrl": "Српски (ћирилица)",
  "sr-Latn": "Srpski (latinica)",
  my: "မြန်မာ",
  "ar-XB": "RTL test (pseudo)",
};

const parseAcceptLanguage = (header) =>
  String(header ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return { tag: tag.trim(), q: q ? Number(q.trim().slice(2)) || 0 : 1 };
    })
    .filter((entry) => entry.tag && entry.tag !== "*")
    .sort((a, b) => b.q - a.q)
    .map((entry) => entry.tag);

export const matchLocale = (tag, locales) => {
  if (!tag) return null;
  const lower = tag.toLowerCase();
  return (
    locales.find((l) => l.toLowerCase() === lower) ??
    locales.find((l) => l.toLowerCase() === lower.split("-")[0]) ??
    locales.find(
      (l) => l.toLowerCase().split("-")[0] === lower.split("-")[0],
    ) ??
    null
  );
};

export const resolveLocale = (
  { userLocale, cookieLocale, acceptLanguage } = {},
  locales = availableLocales(),
) =>
  matchLocale(userLocale, locales) ??
  matchLocale(cookieLocale, locales) ??
  parseAcceptLanguage(acceptLanguage)
    .map((tag) => matchLocale(tag, locales))
    .find(Boolean) ??
  SOURCE_LOCALE;
