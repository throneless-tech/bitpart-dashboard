import { describe, expect, it } from "vitest";
import {
  availableLocales,
  localeDir,
  matchLocale,
  resolveLocale,
} from "./locales";

const locales = ["en", "es", "ar"];

describe("resolveLocale", () => {
  it("prefers the user's choice, then the cookie, then the browser", () => {
    const all = {
      userLocale: "es",
      cookieLocale: "ar",
      acceptLanguage: "en;q=0.9",
    };

    expect(resolveLocale(all, locales)).toBe("es");
    expect(resolveLocale({ ...all, userLocale: null }, locales)).toBe("ar");
    expect(
      resolveLocale({ acceptLanguage: "fr, ar-EG;q=0.8, es;q=0.5" }, locales),
    ).toBe("ar");
  });

  it("falls back to English for anything unknown", () => {
    expect(
      resolveLocale({ userLocale: "de", acceptLanguage: "fr" }, locales),
    ).toBe("en");
    expect(resolveLocale({}, locales)).toBe("en");
  });

  it("matches a region to its language", () => {
    expect(matchLocale("ES-mx", locales)).toBe("es");
    expect(matchLocale("pt", locales)).toBeNull();
  });
});

describe("localeDir", () => {
  it("is rtl for right-to-left languages, including the test locale", () => {
    for (const code of [
      "ar",
      "fa",
      "he",
      "ur",
      "ps",
      "ku-Arab",
      "yi",
      "dv",
      "ar-XB",
    ]) {
      expect(localeDir(code)).toBe("rtl");
    }
    for (const code of ["en", "es", "fr", "ku", "pt-BR"]) {
      expect(localeDir(code)).toBe("ltr");
    }
  });
});

describe("availableLocales", () => {
  it("offers the RTL test locale outside production only", () => {
    const shipped = [
      "en",
      "es",
      "fr",
      "pt-BR",
      "ar",
      "sr-Cyrl",
      "sr-Latn",
      "my",
    ];
    expect(availableLocales({ NODE_ENV: "production" })).toEqual(shipped);
    expect(availableLocales({ NODE_ENV: "development" })).toEqual([
      ...shipped,
      "ar-XB",
    ]);
  });
});
