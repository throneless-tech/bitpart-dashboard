import { SOURCE_LOCALE, availableLocales } from "./locales";
import { i18nFor } from "./instance";

export const emailI18n = (user) =>
  i18nFor(
    availableLocales().includes(user?.locale) ? user.locale : SOURCE_LOCALE,
  );
