const PAGES = [
  ["about", "About Us"],
  ["faq", "FAQ"],
  ["terms", "Terms of Use and Privacy"],
];

export const headerPages = (links = {}, labels = {}) =>
  PAGES.filter(([key]) => links[key]).map(([key, label]) => [
    key,
    links[key],
    labels[key] ?? label,
  ]);
