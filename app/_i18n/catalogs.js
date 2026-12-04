import { messages as en } from "@/locales/en/messages.json";
import { messages as pseudo } from "@/locales/ar-XB/messages.json";

const CATALOGS = { en, "ar-XB": pseudo };

export const loadMessages = (locale) => CATALOGS[locale] ?? en;
