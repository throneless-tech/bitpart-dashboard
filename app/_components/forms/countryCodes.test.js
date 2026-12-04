import { describe, expect, it } from "vitest";
import { countryName, countryOptions } from "./countryCodes";

describe("country names", () => {
  it("come from Intl in the user's language", () => {
    expect(countryName("DE", "Germany", "en")).toBe("Germany");
    expect(countryName("DE", "Germany", "es")).toBe("Alemania");
  });

  it("fall back to the English list", () => {
    expect(countryName(null, "Netherlands Antilles", "es")).toBe(
      "Netherlands Antilles",
    );
    expect(countryName("DE", "Germany", "not a locale!")).toBe("Germany");
  });

  it("keep the dialling codes", () => {
    const options = countryOptions("en");
    expect(options).toHaveLength(250);
    expect(options).toContainEqual({ dial: "49", label: "Germany +49" });
  });
});
