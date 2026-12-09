"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLingui } from "@lingui/react/macro";

import {
  NativeSelectField,
  NativeSelectRoot,
} from "@/app/_components/ui/native-select";
import { chooseLocale } from "@/app/_actions/account";
import { LOCALE_NAMES, availableLocales } from "@/app/_i18n/locales";

export default function LanguageMenu({ locales = availableLocales() }) {
  const { i18n, t } = useLingui();
  const router = useRouter();
  const [pending, setPending] = useState(false);

  if (locales.length < 2) {
    return null;
  }

  const change = async (locale) => {
    setPending(true);
    try {
      await chooseLocale(locale);
      router.refresh();
    } finally {
      setPending(false);
    }
  };

  return (
    <NativeSelectRoot disabled={pending} size="sm" width="auto">
      <NativeSelectField
        aria-label={t`Language`}
        onChange={(e) => change(e.target.value)}
        textTransform="none"
        value={i18n.locale}
      >
        {locales.map((locale) => (
          <option key={locale} lang={locale} value={locale}>
            {LOCALE_NAMES[locale] ?? locale}
          </option>
        ))}
      </NativeSelectField>
    </NativeSelectRoot>
  );
}
