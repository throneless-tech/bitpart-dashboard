import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { availableBotLanguages, cleanLanguages } from "./botLanguages";

describe("availableBotLanguages", () => {
  it("offers only complete catalogs, and the RTL test language outside production", () => {
    const shipped = ["ar", "es", "fr", "my", "pt-BR", "sr-Cyrl", "sr-Latn"];
    expect(availableBotLanguages({ NODE_ENV: "production" })).toEqual(shipped);
    expect(availableBotLanguages({ NODE_ENV: "development" })).toEqual(
      ["ar-XB", ...shipped].sort(),
    );
  });
});

describe("cleanLanguages", () => {
  const allowed = ["en", "ar-XB"];

  it("defaults to English only", () => {
    expect(cleanLanguages({ name: "x" }, allowed)).toMatchObject({
      languages: ["en"],
      defaultLanguage: "en",
      translations: Prisma.DbNull,
    });
  });

  it("drops unknown languages and keeps only translatable fields", () => {
    const out = cleanLanguages(
      {
        languages: ["en", "ar-XB", "xx"],
        defaultLanguage: "xx",
        translations: {
          "ar-XB": { about: "مرحبا", botName: "nope", passcode: "nope" },
          xx: { about: "x" },
        },
      },
      allowed,
    );

    expect(out.languages).toEqual(["en", "ar-XB"]);
    expect(out.defaultLanguage).toBe("en");
    expect(out.translations).toEqual({ "ar-XB": { about: "مرحبا" } });
  });
});
