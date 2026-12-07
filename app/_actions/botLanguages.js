"use server";
import { availableBotLanguages } from "@/app/_lib/botLanguages";
import { endonym } from "@/app/_lib/botFlows";
import { i18nFor } from "@/app/_i18n/server";
import { sampleTexts } from "@/app/_lib/sampleTexts";

export const getBotLanguageOptions = async () =>
  availableBotLanguages().map((code) => ({ code, name: endonym(code) }));

export const getSampleTexts = async (botType, code) =>
  sampleTexts(i18nFor(code))[botType] ?? {};
