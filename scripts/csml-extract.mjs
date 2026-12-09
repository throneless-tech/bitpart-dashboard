import fs from "node:fs";
import path from "node:path";
import PO from "pofile";
import pseudo from "pseudolocale";
import { KEYWORD_CONTEXT, scanCsml } from "../app/_lib/csmlStrings.mjs";
import { FORMAT_STRINGS } from "../app/_lib/csmlFormatStrings.mjs";
import { catalogPath, readCatalog } from "../app/_lib/csmlCatalog.mjs";

const root = process.cwd();
const { locales, sourceLocale, pseudoLocale } = (
  await import(path.join(root, "lingui.config.js"))
).default;

const entries = new Map();
const add = (context, id, reference) => {
  const k = `${context}\u0004${id}`;
  if (!entries.has(k)) entries.set(k, { context, id, references: new Set() });
  entries.get(k).references.add(reference);
};

for (const file of fs.readdirSync("csml").sort()) {
  const template = file.replace(/\.csml$/, "");
  const source = fs.readFileSync(path.join("csml", file), "utf8");
  for (const item of scanCsml(source)) {
    add(
      item.kind === "keyword" ? KEYWORD_CONTEXT : template,
      item.value,
      `csml/${file}`,
    );
  }
}
for (const id of FORMAT_STRINGS)
  add("formatBot", id, "app/_actions/formatBot.js");

const sorted = [...entries.values()].sort(
  (a, b) => a.context.localeCompare(b.context) || a.id.localeCompare(b.id),
);

const KEYWORD_NOTE =
  "A word people type to the bot. Use the same word the translated bot messages tell people to type, e.g. in \"Reply with 'Delete'\". People can always type the English word too.";

const fakeRtl = (text) =>
  text.replace(
    /(\[[^\]]*\]|\{\{[^}]*\}\}|\$\{[^}]*\})|([^[{$]+)/g,
    (m, keep, plain) => keep ?? pseudo(plain),
  );

for (const locale of locales) {
  const previous = readCatalog(locale, root);
  const old = new Map(
    (previous?.items ?? []).map((i) => [
      `${i.msgctxt ?? ""}\u0004${i.msgid}`,
      i,
    ]),
  );
  const po = new PO();
  po.comments = previous?.comments ?? [];
  po.headers = {
    "Content-Type": "text/plain; charset=utf-8",
    "Content-Transfer-Encoding": "8bit",
    Language: locale,
  };
  for (const entry of sorted) {
    const item = new PO.Item();
    item.msgctxt = entry.context;
    item.msgid = entry.id;
    item.references = [...entry.references].sort();
    if (entry.context === KEYWORD_CONTEXT) {
      item.extractedComments = [KEYWORD_NOTE];
    }
    const k = `${entry.context}\u0004${entry.id}`;
    const kept = old.get(k);
    item.msgstr =
      locale === sourceLocale
        ? [""]
        : locale === pseudoLocale
          ? [fakeRtl(entry.id)]
          : (kept?.msgstr ?? [""]);
    if (kept?.flags?.fuzzy && locale !== pseudoLocale) {
      item.flags = { fuzzy: true };
    }
    po.items.push(item);
  }
  fs.mkdirSync(path.dirname(catalogPath(locale, root)), { recursive: true });
  fs.writeFileSync(catalogPath(locale, root), po.toString() + "\n");
}

console.log(`csml: ${sorted.length} messages`);
