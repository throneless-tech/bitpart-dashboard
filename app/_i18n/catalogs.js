import { messages as en } from "@/locales/en/messages.json";
import { messages as es } from "@/locales/es/messages.json";
import { messages as fr } from "@/locales/fr/messages.json";
import { messages as ptBR } from "@/locales/pt-BR/messages.json";
import { messages as ar } from "@/locales/ar/messages.json";
import { messages as srCyrl } from "@/locales/sr-Cyrl/messages.json";
import { messages as srLatn } from "@/locales/sr-Latn/messages.json";
import { messages as my } from "@/locales/my/messages.json";
import { messages as pseudo } from "@/locales/ar-XB/messages.json";

const CATALOGS = {
  en,
  es,
  fr,
  "pt-BR": ptBR,
  ar,
  "sr-Cyrl": srCyrl,
  "sr-Latn": srLatn,
  my,
  "ar-XB": pseudo,
};

export const loadMessages = (locale) => CATALOGS[locale] ?? en;
