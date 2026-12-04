"use client";

import { useMemo } from "react";
import { setupI18n } from "@lingui/core";
import { I18nProvider } from "@lingui/react";

export default function LinguiProvider({ children, locale, messages }) {
  const i18n = useMemo(
    () => setupI18n({ locale, messages: { [locale]: messages } }),
    [locale, messages],
  );

  return <I18nProvider i18n={i18n}>{children}</I18nProvider>;
}
