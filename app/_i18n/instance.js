import { setupI18n } from "@lingui/core";
import { SOURCE_LOCALE, availableLocales } from "./locales";
import { loadMessages } from "./catalogs";

export const i18nFor = (locale = SOURCE_LOCALE) => {
  const chosen = availableLocales().includes(locale) ? locale : SOURCE_LOCALE;
  return setupI18n({
    locale: chosen,
    messages: { [chosen]: loadMessages(chosen) },
  });
};
