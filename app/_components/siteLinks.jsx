"use client";

import { createContext, useContext } from "react";

const SiteLinksContext = createContext({});

export function SiteLinksProvider({ children, links }) {
  return (
    <SiteLinksContext.Provider value={links ?? {}}>
      {children}
    </SiteLinksContext.Provider>
  );
}

export const useSiteLinks = () => useContext(SiteLinksContext);
