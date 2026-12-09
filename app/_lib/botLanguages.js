import fs from "node:fs";
import path from "node:path";
import { Prisma } from "@prisma/client";
import { isCatalogComplete } from "@/app/_lib/csmlCatalog.mjs";
import { PSEUDO_LOCALE, isPseudoEnabled } from "@/app/_i18n/locales";
import { pickTranslatable } from "@/app/_lib/translatableFields";
import { endonym } from "@/app/_lib/botFlows";
import { i18nFor } from "@/app/_i18n/instance";
import { sampleTexts } from "@/app/_lib/sampleTexts";

export const availableBotLanguages = (
  env = process.env,
  root = process.cwd(),
) =>
  fs
    .readdirSync(path.join(root, "locales"))
    .filter((code) => code !== "en")
    .filter((code) => code !== PSEUDO_LOCALE || isPseudoEnabled(env))
    .filter((code) => isCatalogComplete(code, root))
    .sort();

export const botLanguageSettings = () => {
  const codes = availableBotLanguages();
  return {
    options: codes.map((code) => ({ code, name: endonym(code) })),
    samples: Object.fromEntries(
      ["en", ...codes].map((code) => [code, sampleTexts(i18nFor(code))]),
    ),
  };
};

export const cleanLanguages = (
  data,
  allowed = ["en", ...availableBotLanguages()],
) => {
  const wanted = Array.isArray(data.languages) ? data.languages : ["en"];
  const kept = [...new Set(wanted.filter((code) => allowed.includes(code)))];
  const languages = kept.length ? kept : ["en"];
  const defaultLanguage = languages.includes(data.defaultLanguage)
    ? data.defaultLanguage
    : languages[0];
  const translations = Object.fromEntries(
    languages
      .filter((code) => code !== defaultLanguage)
      .map((code) => [code, pickTranslatable(data.translations?.[code] ?? {})]),
  );

  return {
    ...data,
    languages,
    defaultLanguage,
    translations: Object.keys(translations).length
      ? translations
      : Prisma.DbNull,
  };
};
