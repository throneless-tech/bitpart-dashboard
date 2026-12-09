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

import { Button } from "@/app/_components/ui/button";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@/app/_components/ui/native-select";
import { botSchema } from "@/app/_lib/forms";
import {
  TRANSLATABLE_FIELDS,
  pickTranslatable,
} from "@/app/_lib/translatableFields";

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

// starts from the sample texts in the tab's language and the default
// language's public name, for anything not translated yet
function TranslationForm({ code, FormComponent, samples, validators }) {
  const { i18n } = useLingui();
  const { getValues, setValue } = useFormContext();
  const [botType, botName, name] = getValues(["botType", "botName", "name"]);
  const methods = useForm({
    defaultValues: {
      botType,
      botName: botName || "-",
      name: name || "",
      ...samples,
      ...(getValues(`translations.${code}`) ?? {}),
    },
    mode: "onBlur",
    resolver: yupResolver(botSchema(i18n)),
  });

  const [initial] = useState(() => methods.getValues());

  useEffect(() => {
    setValue(`translations.${code}`, pickTranslatable(methods.getValues()));
  }, [code, methods, setValue]);

  useEffect(() => {
    const subscription = methods.watch((values) =>
      setValue(`translations.${code}`, pickTranslatable(values)),
    );
    const registry = validators.current;
    registry[code] = () => methods.trigger();
    return () => {
      subscription.unsubscribe();
      delete registry[code];
    };
  }, [code, methods, setValue, validators]);

  return (
    <FormProvider {...methods}>
      <FormComponent bot={initial} samples={samples} translationOnly />
    </FormProvider>
  );
}

export default function LanguageTabs({ FormComponent, settings, validators }) {
  const { t } = useLingui();
  const { control, getValues, setValue } = useFormContext();
  const botType = useWatch({ control, name: "botType" });
  const languages = useWatch({ control, name: "languages" }) ?? ["en"];
  const defaultLanguage =
    useWatch({ control, name: "defaultLanguage" }) ?? "en";
  const options = settings?.options ?? [];
  const samplesFor = (code) => settings?.samples?.[code]?.[botType] ?? {};
  const [adding, setAdding] = useState("");
  const [activeTab, setActiveTab] = useState(defaultLanguage);

  const names = Object.fromEntries([
    ["en", "English"],
    ...options.map((o) => [o.code, o.name]),
  ]);
  const allCodes = Object.keys(names);
  const addable = allCodes.filter((code) => !languages.includes(code));
  const extra = languages.filter((code) => code !== defaultLanguage);
  const tabs = [defaultLanguage, ...extra];
  const currentTab = tabs.includes(activeTab) ? activeTab : defaultLanguage;

  // the default language's text lives in the main form, the others in
  // translations, so changing the default swaps them
  const changeDefault = (next) => {
    const current = getValues();
    const translations = { ...(current.translations ?? {}) };
    let incoming;
    let nextLanguages;

    if (languages.includes(next)) {
      translations[defaultLanguage] = pickTranslatable(current);
      incoming = translations[next] ?? samplesFor(next);
      delete translations[next];
      nextLanguages = languages;
    } else {
      const oldSamples = samplesFor(defaultLanguage);
      incoming = Object.fromEntries(
        Object.entries(samplesFor(next)).filter(
          ([field]) => current[field] === oldSamples[field],
        ),
      );
      nextLanguages = languages.map((l) => (l === defaultLanguage ? next : l));
    }

    for (const field of TRANSLATABLE_FIELDS) {
      if (incoming[field] !== undefined) setValue(field, incoming[field]);
    }
    setValue("translations", translations);
    setValue("languages", nextLanguages);
    setValue("defaultLanguage", next);
    setActiveTab(next);
  };

  const remove = (code) => {
    setActiveTab(tabs[tabs.indexOf(code) - 1] ?? defaultLanguage);
    setValue(
      "languages",
      languages.filter((l) => l !== code),
    );
    setValue(`translations.${code}`, undefined);
  };

  if (!options.length && languages.length < 2) {
    return <FormComponent samples={samplesFor(defaultLanguage)} />;
  }

  return (
    <Box>
      <Stack direction="row" gap={10} marginBottom={4} wrap="nowrap">
        <Field.Root width="auto">
          <Field.Label>{t`Default language`}</Field.Label>
          <NativeSelectRoot size="sm" width="48">
            <NativeSelectField
              onChange={(e) => changeDefault(e.target.value)}
              value={defaultLanguage}
            >
              {allCodes.map((code) => (
                <option key={code} value={code}>
                  {names[code] ?? code}
                </option>
              ))}
            </NativeSelectField>
          </NativeSelectRoot>
        </Field.Root>
        {addable.length ? (
          <Field.Root width="auto">
            <Field.Label>{t`Add a language`}</Field.Label>
            <Stack direction="row">
              <NativeSelectRoot size="sm" width="48">
                <NativeSelectField
                  onChange={(e) => setAdding(e.target.value)}
                  value={adding}
                >
                  <option value="">{t`Choose a language`}</option>
                  {addable.map((code) => (
                    <option key={code} value={code}>
                      {names[code] ?? code}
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
          </Field.Root>
        ) : null}
      </Stack>
      <Text color="fg.muted" fontSize="sm" marginBottom={4}>
        <Trans>
          The bot name and disappearing messages timer are shared by every
          language, and the bot's Signal profile uses the default language's
          public name. People choose a language when they first message the bot,
          and can send "language" to choose again.
        </Trans>
      </Text>
      <Tabs.Root
        lazyMount={false}
        onValueChange={(e) => setActiveTab(e.value)}
        value={currentTab}
        variant="line"
      >
        <Tabs.List>
          {tabs.map((code) => (
            <Tabs.Trigger key={code} value={code}>
              {names[code] ?? code}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
        <Tabs.Content value={defaultLanguage}>
          <FormComponent samples={samplesFor(defaultLanguage)} />
        </Tabs.Content>
        {extra.map((code) => (
          <Tabs.Content key={code} value={code}>
            <TranslationForm
              code={code}
              FormComponent={FormComponent}
              samples={samplesFor(code)}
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
