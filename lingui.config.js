const { defineConfig } = require("@lingui/cli");
const { formatter } = require("@lingui/format-po");

module.exports = defineConfig({
  sourceLocale: "en",
  locales: [
    "en",
    "es",
    "fr",
    "pt-BR",
    "ar",
    "sr-Cyrl",
    "sr-Latn",
    "my",
    "ar-XB",
  ],
  pseudoLocale: "ar-XB",
  fallbackLocales: { default: "en" },
  catalogs: [
    {
      path: "<rootDir>/locales/{locale}/messages",
      include: ["<rootDir>/app", "<rootDir>/auth.js"],
      exclude: ["**/node_modules/**", "**/*.test.js"],
    },
  ],
  format: formatter({ lineNumbers: false }),
  compileNamespace: "json",
});
