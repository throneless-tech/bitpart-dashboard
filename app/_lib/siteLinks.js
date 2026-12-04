const DEFAULTS = {
  about: "https://bitp.art/about",
  faq: "https://bitp.art/faq",
  terms: "https://bitp.art/tou-and-privacy",
  privacy: "https://bitp.art/tou-and-privacy#privacy-policy",
};

const VARIABLES = {
  about: "ABOUT_URL",
  faq: "FAQ_URL",
  terms: "TERMS_URL",
  privacy: "PRIVACY_URL",
  donate: "DONATE_URL",
};

const clean = (value) => (typeof value === "string" ? value.trim() : value);

export const siteLinks = (env = process.env) =>
  Object.fromEntries(
    Object.entries(VARIABLES).map(([key, name]) => {
      const value = clean(env[name]);
      return [key, (value === undefined ? DEFAULTS[key] : value) || null];
    }),
  );
