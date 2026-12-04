"use client";

import { ChakraProvider, LocaleProvider } from "@chakra-ui/react";
import { ColorModeProvider } from "./color-mode";
import { system } from "@/theme";

export function Provider({ dir, locale, ...props }) {
  return (
    <ChakraProvider value={system}>
      <LocaleProvider locale={locale ?? (dir === "rtl" ? "ar" : "en")}>
        <ColorModeProvider {...props} />
      </LocaleProvider>
    </ChakraProvider>
  );
}
