import { cookies, headers } from "next/headers";
import { setupI18n } from "@lingui/core";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { SOURCE_LOCALE, availableLocales, resolveLocale } from "./locales";
import { loadMessages } from "./catalogs";

export const getLocale = async () => {
  const session = await auth().catch(() => null);
  const user = session
    ? await prisma.user
        .findUnique({
          where: { id: session.user.id },
          select: { locale: true },
        })
        .catch(() => null)
    : null;

  return resolveLocale({
    userLocale: user?.locale,
    cookieLocale: (await cookies()).get("locale")?.value,
    acceptLanguage: (await headers()).get("accept-language"),
  });
};

export const i18nFor = (locale = SOURCE_LOCALE) => {
  const chosen = availableLocales().includes(locale) ? locale : SOURCE_LOCALE;
  const i18n = setupI18n({
    locale: chosen,
    messages: { [chosen]: loadMessages(chosen) },
  });
  return i18n;
};

export const getI18n = async () => i18nFor(await getLocale());
