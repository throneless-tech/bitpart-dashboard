import { setupI18n } from "@lingui/core";
import { SOURCE_LOCALE, availableLocales } from "./locales";
import { loadMessages } from "./catalogs";

export const emailI18n = (user) => {
  const locale = availableLocales().includes(user?.locale)
    ? user.locale
    : SOURCE_LOCALE;

  return setupI18n({ locale, messages: { [locale]: loadMessages(locale) } });
};
