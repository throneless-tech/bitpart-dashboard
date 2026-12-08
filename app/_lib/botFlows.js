import fs from "node:fs/promises";
import { csmlTranslator } from "@/app/_lib/csmlCatalog.mjs";
import { localizeCsml, markRtl } from "@/app/_lib/csmlStrings.mjs";
import { localeDir } from "@/app/_i18n/locales";
import { escapeSpecials } from "@/app/_utils/escapeSpecials";
import { pickTranslatable } from "@/app/_lib/translatableFields";

export const LANGUAGE_ENDONYMS = {
  en: "English",
  es: "Español",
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
    csmlTranslator(languages[0]),
  );
  const pickerFlow = pickerCsml(languages, picker);
  const flows = [
    flow(
      "Default",
      localeDir(languages[0]) === "rtl" ? markRtl(pickerFlow) : pickerFlow,
    ),
  ];

  for (const code of languages) {
    const fields =
      code === languages[0]
        ? {}
        : escapeSpecials(pickTranslatable(data.translations?.[code] ?? {}));
    const csml = await format({ ...data, ...fields }, passcode, code);
    flows.push(flow(flowId(code), csml));
  }

  return flows;
};
