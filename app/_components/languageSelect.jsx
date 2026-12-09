"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Text } from "@chakra-ui/react";
import { useLingui } from "@lingui/react/macro";

import { setLocale } from "@/app/_actions/account";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@/app/_components/ui/native-select";

export default function LanguageSelect({ account }) {
  const { t } = useLingui();
  const [value, setValue] = useState(account.locale);
  const router = useRouter();
  const [pending, setPending] = useState(false);

  if (!account.locales || account.locales.length < 2) {
    return null;
  }

  const change = async (next) => {
    setValue(next);
    setPending(true);
    try {
      await setLocale(account.username, next);
      router.refresh();
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <NativeSelectRoot disabled={pending} size="sm" width="64">
        <NativeSelectField
          aria-label={t`Language`}
          onChange={(e) => change(e.target.value)}
          value={value}
        >
          <option value="">{t`Same as my browser`}</option>
          {account.locales.map((locale) => (
            <option key={locale.code} value={locale.code}>
              {locale.name}
            </option>
          ))}
        </NativeSelectField>
      </NativeSelectRoot>
      <Text color="fg.muted" fontSize="sm" marginTop={2}>
        {t`Used for the dashboard and the emails we send you.`}
      </Text>
    </>
  );
}
