import { describe, expect, it } from "vitest";
import { siteLinks } from "./siteLinks";
import { headerPages } from "./headerPages";
import { homePath } from "./homePath";

describe("siteLinks", () => {
  it("defaults to the website pages and no donate link", () => {
    expect(siteLinks({})).toEqual({
      about: "https://bitp.art/about",
      faq: "https://bitp.art/faq",
      terms: "https://bitp.art/tou-and-privacy",
      privacy: "https://bitp.art/tou-and-privacy#privacy-policy",
      donate: null,
    });
  });

  it("uses the env, and an empty value hides the link", () => {
    expect(
      siteLinks({
        ABOUT_URL: " https://example.org/about ",
        FAQ_URL: "",
        DONATE_URL: "https://example.org/donate",
      }),
    ).toMatchObject({
      about: "https://example.org/about",
      faq: null,
      donate: "https://example.org/donate",
    });
  });
});

describe("headerPages", () => {
  it("lists only the links that are set", () => {
    expect(
      headerPages({ about: "https://a", faq: null, terms: "https://t" }),
    ).toEqual([
      ["about", "https://a", "About Us"],
      ["terms", "https://t", "Terms of Use and Privacy"],
    ]);
    expect(headerPages({})).toEqual([]);
  });
});

describe("homePath", () => {
  it("sends logged in users to their bots and others to log in", () => {
    expect(homePath({ user: { id: "u1" } })).toBe("/my-bots");
    expect(homePath(null)).toBe("/login");
  });
});

describe("appBaseUrl", () => {
  it("is the dashboard's own url", async () => {
    const { appBaseUrl } = await import("./appUrl");

    expect(appBaseUrl({ APP_URL: "https://dashboard.bitp.art" }).host).toBe(
      "dashboard.bitp.art",
    );
    expect(appBaseUrl({}).host).toBe("localhost:3000");
  });
});

describe("robots", () => {
  it("keeps the dashboard out of search engines", async () => {
    const { default: robots } = await import("@/app/robots");

    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });
});
