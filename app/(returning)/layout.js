// base imports
import React from "react";

// chakra provider
import { Provider } from "@/app/_components/ui/provider";
import { appBaseUrl } from "@/app/_lib/appUrl";
import { t } from "@lingui/core/macro";
import { getI18n } from "@/app/_i18n/server";

// import localFont from "next/font/local";
// import "./globals.css";

// const geistSans = localFont({
//   src: "../fonts/GeistVF.woff",
//   variable: "--font-geist-sans",
//   weight: "100 900",
// });
// const geistMono = localFont({
//   src: "../fonts/GeistMonoVF.woff",
//   variable: "--font-geist-mono",
//   weight: "100 900",
// });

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

export default function RootLayout({ children }) {
  return <Provider>{children}</Provider>;
}
