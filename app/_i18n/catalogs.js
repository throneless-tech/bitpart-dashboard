import { messages as en } from "@/locales/en/messages.json";
import { messages as es } from "@/locales/es/messages.json";
import { messages as pseudo } from "@/locales/ar-XB/messages.json";

const CATALOGS = { en, es, "ar-XB": pseudo };

export const loadMessages = (locale) => CATALOGS[locale] ?? en;
