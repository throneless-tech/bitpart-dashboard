import fs from "node:fs";
import path from "node:path";
import PO from "pofile";

const cache = new Map();

export const catalogPath = (locale, root = process.cwd()) =>
  path.join(root, "locales", locale, "csml.po");

export const readCatalog = (locale, root) => {
  const file = catalogPath(locale, root);
  if (!fs.existsSync(file)) return null;
  return PO.parse(fs.readFileSync(file, "utf8"));
};

const key = (context, id) => `${context}\u0004${id}`;

export const csmlTranslator = (locale, root) => {
  const cacheKey = `${root ?? ""}|${locale}`;
  if (!cache.has(cacheKey)) {
    const po = readCatalog(locale, root);
    const map = new Map();
    for (const item of po?.items ?? []) {
      if (item.msgstr?.[0])
        map.set(key(item.msgctxt ?? "", item.msgid), item.msgstr[0]);
    }
    cache.set(cacheKey, map);
  }
  const map = cache.get(cacheKey);
  return (context, id) => map.get(key(context, id)) ?? null;
};

export const isCatalogComplete = (locale, root) => {
  const po = readCatalog(locale, root);
  return !!po?.items.length && po.items.every((item) => !!item.msgstr?.[0]);
};

export const clearCsmlCache = () => cache.clear();
