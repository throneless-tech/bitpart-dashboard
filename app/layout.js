import React from "react";
import { connection } from "next/server";

import { Provider } from "@/app/_components/ui/provider";
import { appBaseUrl } from "@/app/_lib/appUrl";
import { SiteLinksProvider } from "@/app/_components/siteLinks";
import { siteLinks } from "@/app/_lib/siteLinks";

import { geist } from "./fonts";

export const metadata = {
  metadataBase: appBaseUrl(),
  title: "Bitpart",
  description:
    "Bitpart is a one-to-many messaging tool that plugs into Signal. It was designed with rights defenders, activists and journalists operating in risky or repressive environments, and is intended for anyone needing to communicate with a large network safely over Signal.",
};

export default async function RootLayout({ children }) {
  await connection();

  return (
    <html lang="en" className={geist.className} suppressHydrationWarning>
      <body>
        <SiteLinksProvider links={siteLinks()}>
          <Provider>{children}</Provider>
        </SiteLinksProvider>
      </body>
    </html>
  );
}
