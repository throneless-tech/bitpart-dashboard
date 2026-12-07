export const TRANSLATABLE_FIELDS = [
  "name",
  "about",
  "description",
  "safetyTips",
  "privacyPolicy",
  "faq",
  "problems",
  "locations",
  "referral",
  "responseTime",
  "storageAccess",
  "activationInstructions",
  "helpInstructions",
];

export const pickTranslatable = (values = {}) =>
  Object.fromEntries(
    TRANSLATABLE_FIELDS.filter((field) => values?.[field] !== undefined).map(
      (field) => [field, values[field]],
    ),
  );
