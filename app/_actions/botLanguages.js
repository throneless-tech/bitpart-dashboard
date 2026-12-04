"use server";
import { availableBotLanguages } from "@/app/_lib/botLanguages";
import { endonym } from "@/app/_lib/botFlows";

export const getBotLanguageOptions = async () =>
  availableBotLanguages().map((code) => ({ code, name: endonym(code) }));
