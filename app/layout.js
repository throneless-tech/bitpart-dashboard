import React from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { isMaintenanceOn, maintenanceBlocks } from "@/app/_lib/maintenance";
import Maintenance, { MaintenanceBanner } from "@/app/_components/maintenance";

import { Provider } from "@/app/_components/ui/provider";
import { SiteLinksProvider } from "@/app/_components/siteLinks";
import { siteLinks } from "@/app/_lib/siteLinks";
import { appBaseUrl } from "@/app/_lib/appUrl";
import { t } from "@lingui/core/macro";
import { getI18n } from "@/app/_i18n/server";
import LinguiProvider from "@/app/_i18n/provider";
import { getLocale } from "@/app/_i18n/server";
import { loadMessages } from "@/app/_i18n/catalogs";
import { localeDir } from "@/app/_i18n/locales";

import { geist } from "./fonts";

export const generateMetadata = async () => {
  const i18n = await getI18n();
  return {
    metadataBase: appBaseUrl(),
    title: "Bitpart",
    description: t(
      i18n,
    )`Bitpart is a one-to-many messaging tool that plugs into Signal. It was designed with rights defenders, activists and journalists operating in risky or repressive environments, and is intended for anyone needing to communicate with a large network safely over Signal.`,
  };
};

export default async function RootLayout({ children }) {
  await connection();
  const locale = await getLocale();
  const dir = localeDir(locale);
  const maintenance = await isMaintenanceOn();
  const session = maintenance ? await auth() : null;
  const blocked = maintenanceBlocks({
    maintenance,
    session,
    url: (await headers()).get("x-url"),
  });

  return (
    <html
      className={geist.className}
      dir={dir}
      lang={locale}
      suppressHydrationWarning
    >
      <body>
        <LinguiProvider locale={locale} messages={loadMessages(locale)}>
          <SiteLinksProvider links={siteLinks()}>
            <Provider dir={dir} locale={locale}>
              {maintenance ? (
                <MaintenanceBanner admin={!!session?.user?.isAdmin} />
              ) : null}
              {blocked ? <Maintenance /> : children}
            </Provider>
          </SiteLinksProvider>
        </LinguiProvider>
      </body>
    </html>
  );
}
