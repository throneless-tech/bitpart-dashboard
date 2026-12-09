import { describe, expect, it, vi } from "vitest";
import {
  botLanguages,
  buildFlows,
  PICKER_TEMPLATE,
  pickerCsml,
  pickerText,
} from "./botFlows";
import fs from "node:fs";

const format = vi.fn(
  async (data, passcode, language) =>
    `start:\n  say "${language}:${data.about}"\n`,
);

describe("buildFlows", () => {
  it("gives single-language bots exactly one Default flow", async () => {
    const flows = await buildFlows(
      { botType: "tipline", about: "hi" },
      "AB12",
      format,
    );

    expect(flows).toEqual([
      {
        id: "Default",
        name: "Default",
        content: 'start:\n  say "en:hi"\n',
        commands: [],
      },
    ]);
    expect(format).toHaveBeenCalledWith(expect.anything(), "AB12", "en");
  });

  it("keeps custom bots single-language", async () => {
    const flows = await buildFlows(
      { botType: "custom", templateId: "t1", languages: ["en", "ar-XB"] },
      "AB12",
      format,
    );
    expect(flows.map((f) => f.id)).toEqual(["Default"]);
  });

  it("adds a picker and a flow per language, with translated fields", async () => {
    const flows = await buildFlows(
      {
        botType: "tipline",
        about: "hello",
        languages: ["en", "ar-XB"],
        defaultLanguage: "ar-XB",
        translations: { en: { about: "hello (en)" } },
      },
      "AB12",
      format,
    );

    expect(flows.map((f) => f.id)).toEqual([
      "Default",
      "lang_ar_XB",
      "lang_en",
    ]);
    expect(flows[1].content).toContain('say "ar-XB:hello"');
    expect(flows[2].content).toContain('say "en:hello (en)"');
    expect(flows[0].content).toContain("goto pick_language_step");
    expect(flows[0].content).toContain("1. Pseudo RTL\n2. English");
  });
});

describe("pickerCsml", () => {
  it("goes to a remembered language, else lists them by endonym", () => {
    const csml = pickerCsml(
      ["en", "es"],
      fs.readFileSync(PICKER_TEMPLATE, "utf8"),
    );

    expect(csml).toContain('if (language == "en") {\n    goto flow lang_en');
    expect(csml).toContain("1. English\n2. Español\n");
    expect(csml).toContain(
      'event == 2 || event.to_lowercase() == "español" || event.to_lowercase() == "es"',
    );
    expect(csml).toContain('remember language = "es"\n    goto flow lang_es');
  });
});

describe("pickerText", () => {
  const id =
    "Please select the number of your preferred language to proceed:\n\n[languageList]\n\nSay 'language' at any time to return to this menu.";

  it("gives the intro and outro in every language around one list", () => {
    expect(pickerText(id, ["es", "en"])).toBe(
      "Selecciona el número de tu idioma preferido para continuar:\n\nPlease select the number of your preferred language to proceed:\n\n[languageList]\n\nEscribe 'idioma' en cualquier momento para volver a este menú.\n\nSay 'language' at any time to return to this menu.",
    );
  });

  it("marks right-to-left lines and doesn't repeat identical text", () => {
    const text = pickerText(id, ["ar-XB", "en", "en"]);
    expect(text.startsWith("\u200F")).toBe(true);
    expect(text.match(/Please select/g)).toHaveLength(1);
  });
});

describe("botLanguages", () => {
  it("puts the default first and falls back to English", () => {
    expect(botLanguages({})).toEqual(["en"]);
    expect(
      botLanguages({ languages: ["en", "es"], defaultLanguage: "es" }),
    ).toEqual(["es", "en"]);
    expect(botLanguages({ languages: ["es"], defaultLanguage: "en" })).toEqual([
      "es",
    ]);
  });
});

describe("workflow templates", () => {
  const templates = fs.readdirSync("csml").filter((f) => f !== "picker.csml");

  it.each(templates)(
    "%s offers 'language' wherever it offers 'delete'",
    (file) => {
      const csml = fs.readFileSync(`csml/${file}`, "utf8");
      const live = csml
        .split("\n")
        .filter((line) => !line.trim().startsWith("//"))
        .join("\n");
      const count = (re) => (live.match(re) ?? []).length;

      expect(count(/event\.to_lowercase\(\) == "delete"/g)).toBe(
        count(
          /event\.to_lowercase\(\) == "language"\) \{\n\s*goto select_language_step/g,
        ),
      );
      expect(csml).toMatch(
        /\nselect_language_step:\n {2}forget language\n {2}goto flow Default\n$/,
      );
    },
  );
});
