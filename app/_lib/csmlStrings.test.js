import { describe, expect, it } from "vitest";
import { localizeCsml, markRtl, scanCsml } from "./csmlStrings.mjs";
import { csmlTranslator, isCatalogComplete } from "./csmlCatalog.mjs";

const source = `start:
  // say "not this"
  remember contact_preference = "phone"
  if (passcode.contains("[passcode]")) { goto a }
  if (event.to_lowercase() == "delete") {
    say "Your data is gone."
  }
  do x = App("ems", method_id = "codes")
  say Text("Hi [name].")`;

const dict = {
  "keyword\u0004delete": "Borrar",
  "tipline\u0004Your data is gone.": 'Tus "datos" ya no están.',
};
const translate = (context, id) => dict[`${context}\u0004${id}`] ?? null;

describe("scanCsml", () => {
  it("finds text and keyword literals only", () => {
    expect(scanCsml(source).map((i) => [i.kind, i.value])).toEqual([
      ["keyword", "delete"],
      ["text", "Your data is gone."],
      ["text", "Hi [name]."],
    ]);
  });
});

describe("localizeCsml", () => {
  it("leaves English untouched", () => {
    expect(localizeCsml(source, "tipline", () => null)).toBe(source);
  });

  it("translates text, escapes quotes and accepts both keywords", () => {
    const out = localizeCsml(source, "tipline", translate);

    expect(out).toContain('say "Tus \\"datos\\" ya no están."');
    expect(out).toContain(
      '(event.to_lowercase() == "delete" || event.to_lowercase() == "borrar")',
    );
    expect(out).toContain('say Text("Hi [name].")');
    expect(out).toContain('remember contact_preference = "phone"');
    expect(out).toContain('passcode.contains("[passcode]")');
    expect(out).toContain('App("ems", method_id = "codes")');
    expect(out).toContain('// say "not this"');
  });
});

describe("csml catalogs", () => {
  it("only count a language as complete when every message is translated", () => {
    expect(isCatalogComplete("en")).toBe(false);
    expect(isCatalogComplete("ar-XB")).toBe(true);
    expect(isCatalogComplete("xx")).toBe(false);
    expect(csmlTranslator("en")("keyword", "delete")).toBeNull();
    expect(csmlTranslator("ar-XB")("keyword", "delete")).toBeTruthy();
  });
});

describe("markRtl", () => {
  it("starts every line of bot text with a right-to-left mark, once", () => {
    const source =
      'start:\n  say "[name]\n2. FAQ"\n  if (event.to_lowercase() == "x") {\n    say "ok"\n  }\n';
    const marked = markRtl(source);

    expect(marked).toBe(
      'start:\n  say "\u200F[name]\n\u200F2. FAQ"\n  if (event.to_lowercase() == "x") {\n    say "\u200Fok"\n  }\n',
    );
    expect(markRtl(marked)).toBe(marked);
  });
});
