import { describe, expect, it, vi } from "vitest";
import {
  botLanguages,
  buildFlows,
  pickerCsml,
  withLanguageKeyword,
} from "./botFlows";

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
    expect(flows[2].content).toMatch(
      /if \(event\.to_lowercase\(\) == "language"\) \{\n {4}forget language\n {4}goto flow Default/,
    );
    expect(flows[1].content).toMatch(
      /event\.to_lowercase\(\) == "language" \|\| event\.to_lowercase\(\) == "[^"]+"/,
    );
  });
});

describe("pickerCsml", () => {
  it("goes to a remembered language, else lists them by endonym", () => {
    const csml = pickerCsml(["en", "es"]);

    expect(csml).toContain('if (language == "en") {\n    goto flow lang_en');
    expect(csml).toContain('say "1. English\n2. español"');
    expect(csml).toContain(
      'event == 2 || event.to_lowercase() == "español" || event.to_lowercase() == "es"',
    );
    expect(csml).toContain('remember language = "es"\n    goto flow lang_es');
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

describe("withLanguageKeyword", () => {
  it("only touches the start step", () => {
    expect(
      withLanguageKeyword('intro:\n  say "x"\nstart:\n  say "y"\n', "en"),
    ).toBe(
      'intro:\n  say "x"\nstart:\n  if (event.to_lowercase() == "language") {\n    forget language\n    goto flow Default\n  }\n  say "y"\n',
    );
  });
});
