import fs from "node:fs/promises";
import { csmlTranslator } from "@/app/_lib/csmlCatalog.mjs";
import { localizeCsml } from "@/app/_lib/csmlStrings.mjs";
import { localeDir } from "@/app/_i18n/locales";
import { escapeSpecials } from "@/app/_utils/escapeSpecials";
import { pickTranslatable } from "@/app/_lib/translatableFields";

export const LANGUAGE_ENDONYMS = {
  en: "English",
  es: "Español",
  fr: "Français",
  "pt-BR": "Português (Brasil)",
  ar: "العربية",
  "sr-Cyrl": "Српски (ћирилица)",
  "sr-Latn": "Srpski (latinica)",
  my: "မြန်မာ",
  "ar-XB": "Pseudo RTL",
};

export const endonym = (code) => {
  if (LANGUAGE_ENDONYMS[code]) return LANGUAGE_ENDONYMS[code];
  try {
    return new Intl.DisplayNames([code], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
};

const flowId = (code) => `lang_${code.replace(/[^A-Za-z0-9]/g, "_")}`;

const quote = (text) =>
  `"${String(text).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

export const PICKER_TEMPLATE = "csml/picker.csml";

const RLM = "\u200F";

const unique = (texts) => [...new Set(texts.filter(Boolean))];

// the picker is shown before anyone has chosen a language, so its text is
// given in every language: each intro, the list once, then each outro
export const pickerText = (id, languages) => {
  const parts = languages.map((code) => {
    const text = csmlTranslator(code)("picker", id) ?? id;
    const mark = (part) =>
      localeDir(code) === "rtl"
        ? part
            .split("\n")
            .map((line) => RLM + line)
            .join("\n")
        : part;
    const [before, after = ""] = text.split("[languageList]");
    return [mark(before.trim()), mark(after.trim())];
  });
  return unique([
    unique(parts.map(([before]) => before)).join("\n\n"),
    id.includes("[languageList]") ? "[languageList]" : "",
    unique(parts.map(([, after]) => after)).join("\n\n"),
  ]).join("\n\n");
};

export const pickerCsml = (languages, template) => {
  const remembered = languages
    .map(
      (code) =>
        `  if (language == ${quote(code)}) {\n    goto flow ${flowId(code)}\n  }`,
    )
    .join("\n");
  const list = languages
    .map((code, i) => `${i + 1}. ${endonym(code)}`)
    .join("\n");
  const choices = languages
    .map(
      (code, i) =>
        `  if (event == ${i + 1} || event.to_lowercase() == ${quote(endonym(code).toLowerCase())} || event.to_lowercase() == ${quote(code.toLowerCase())}) {\n    remember language = ${quote(code)}\n    goto flow ${flowId(code)}\n  }`,
    )
    .join("\n");

  return template
    .replace("[rememberedLanguages]", remembered)
    .replace("[languageList]", quote(list).slice(1, -1))
    .replace("[languageChoices]", choices);
};

export const botLanguages = (data) => {
  const languages =
    Array.isArray(data?.languages) && data.languages.length
      ? [...new Set(data.languages)]
      : ["en"];
  const defaultLanguage = languages.includes(data?.defaultLanguage)
    ? data.defaultLanguage
    : languages[0];
  return [defaultLanguage, ...languages.filter((l) => l !== defaultLanguage)];
};

const flow = (id, content) => ({ id, name: id, content, commands: [] });

export const buildFlows = async (data, passcode, format) => {
  const languages =
    data?.botType === "custom" || data?.templateId
      ? ["en"]
      : botLanguages(data);

  if (languages.length === 1) {
    return [flow("Default", await format(data, passcode, languages[0]))];
  }

  const picker = localizeCsml(
    await fs.readFile(PICKER_TEMPLATE, "utf8"),
    "picker",
    (context, id) => (context === "picker" ? pickerText(id, languages) : null),
  );
  const flows = [flow("Default", pickerCsml(languages, picker))];

  for (const code of languages) {
    const fields =
      code === languages[0]
        ? {}
        : escapeSpecials(pickTranslatable(data.translations?.[code] ?? {}));
    const csml = await format(
      { ...data, ...fields },
      passcode,
      code,
      languages[0],
    );
    flows.push(flow(flowId(code), csml));
  }

  return flows;
};
