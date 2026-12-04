"use client";

import { useEffect, useRef, useState } from "react";
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch,
} from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Box, Field, Stack, Tabs, Text } from "@chakra-ui/react";
import { Trans, useLingui } from "@lingui/react/macro";

import { getBotLanguageOptions } from "@/app/_actions/botLanguages";
import { Button } from "@/app/_components/ui/button";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@/app/_components/ui/native-select";
import { botSchema } from "@/app/_lib/forms";
import { pickTranslatable } from "@/app/_lib/translatableFields";

export const useTranslationValidation = () => {
  const validators = useRef({});
  const validateAll = async () => {
    const results = await Promise.all(
      Object.values(validators.current).map((validate) => validate()),
    );
    return results.every(Boolean);
  };
  return { validators, validateAll };
};

function TranslationForm({ code, FormComponent, validators }) {
  const { i18n } = useLingui();
  const parent = useFormContext();
  const [botType, botName, name] = parent.getValues([
    "botType",
    "botName",
    "name",
  ]);
  const methods = useForm({
    defaultValues: {
      botType,
      botName: botName || "-",
      name: name || "-",
      ...(parent.getValues(`translations.${code}`) ?? {}),
    },
    mode: "onBlur",
    resolver: yupResolver(botSchema(i18n)),
  });

  useEffect(() => {
    const subscription = methods.watch((values) =>
      parent.setValue(`translations.${code}`, pickTranslatable(values)),
    );
    const registry = validators.current;
    registry[code] = () => methods.trigger();
    return () => {
      subscription.unsubscribe();
      delete registry[code];
    };
  }, [code, methods, parent, validators]);

  return (
    <FormProvider {...methods}>
      <FormComponent bot={methods.getValues()} translationOnly />
    </FormProvider>
  );
}

export default function LanguageTabs({ FormComponent, validators }) {
  const { t } = useLingui();
  const { control, setValue } = useFormContext();
  const languages = useWatch({ control, name: "languages" }) ?? ["en"];
  const defaultLanguage =
    useWatch({ control, name: "defaultLanguage" }) ?? "en";
  const [options, setOptions] = useState([]);
  const [adding, setAdding] = useState("");

  useEffect(() => {
    getBotLanguageOptions().then(setOptions);
  }, []);

  const names = Object.fromEntries([
    ["en", "English"],
    ...options.map((o) => [o.code, o.name]),
  ]);
  const addable = options.filter((o) => !languages.includes(o.code));
  const extra = languages.filter((code) => code !== defaultLanguage);

  const remove = (code) => {
    setValue(
      "languages",
      languages.filter((l) => l !== code),
    );
    setValue(`translations.${code}`, undefined);
  };

  if (!options.length && languages.length < 2) {
    return <FormComponent />;
  }

  return (
    <Box>
      <Stack direction="row" gap={4} marginBottom={4} wrap="wrap">
        <Field.Root width="auto">
          <Field.Label>{t`Default language`}</Field.Label>
          <NativeSelectRoot size="sm" width="48">
            <NativeSelectField
              onChange={(e) => setValue("defaultLanguage", e.target.value)}
              value={defaultLanguage}
            >
              {languages.map((code) => (
                <option key={code} value={code}>
                  {names[code] ?? code}
                </option>
              ))}
            </NativeSelectField>
          </NativeSelectRoot>
        </Field.Root>
        {addable.length ? (
          <Stack alignItems="end" direction="row">
            <NativeSelectRoot size="sm" width="48">
              <NativeSelectField
                aria-label={t`Add language`}
                onChange={(e) => setAdding(e.target.value)}
                value={adding}
              >
                <option value="">{t`Choose a language`}</option>
                {addable.map((o) => (
                  <option key={o.code} value={o.code}>
                    {o.name}
                  </option>
                ))}
              </NativeSelectField>
            </NativeSelectRoot>
            <Button
              color="fg"
              disabled={!adding}
              noArrow
              onClick={() => {
                setValue("languages", [...languages, adding]);
                setAdding("");
              }}
              size="sm"
              variant="outline"
            >
              {t`Add language`}
            </Button>
          </Stack>
        ) : null}
      </Stack>
      <Text color="fg.muted" fontSize="sm" marginBottom={4}>
        <Trans>
          The bot name, public name and disappearing messages timer are shared
          by every language. People choose a language when they first message
          the bot, and can send "language" to choose again.
        </Trans>
      </Text>
      <Tabs.Root
        defaultValue={defaultLanguage}
        lazyMount={false}
        variant="line"
      >
        <Tabs.List>
          {[defaultLanguage, ...extra].map((code) => (
            <Tabs.Trigger key={code} value={code}>
              {names[code] ?? code}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value={defaultLanguage}>
          <FormComponent />
        </Tabs.Content>
        {extra.map((code) => (
          <Tabs.Content key={code} value={code}>
            <TranslationForm
              code={code}
              FormComponent={FormComponent}
              validators={validators}
            />
            <Button
              color="fg"
              marginTop={4}
              noArrow
              onClick={() => remove(code)}
              size="sm"
              variant="outline"
            >
              {t`Remove this language`}
            </Button>
          </Tabs.Content>
        ))}
      </Tabs.Root>
    </Box>
  );
}
