const PAGES = [
  ["about", "About Us"],
  ["faq", "FAQ"],
  ["terms", "Terms of Use and Privacy"],
];

export const headerPages = (links = {}) =>
  PAGES.filter(([key]) => links[key]).map(([key, label]) => [
    key,
    links[key],
    label,
  ]);
