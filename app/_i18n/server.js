import { cookies, headers } from "next/headers";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { resolveLocale } from "./locales";
import { i18nFor } from "./instance";

export { i18nFor };

const userLocale = async () => {
  const session = await auth();
  if (!session) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { locale: true },
  });
  return user?.locale ?? null;
};

const attempt = async (fn) => {
  try {
    return await fn();
  } catch {
    return null;
  }
};

export const getLocale = async () =>
  resolveLocale({
    userLocale: await attempt(userLocale),
    cookieLocale: await attempt(
      async () => (await cookies()).get("locale")?.value,
    ),
    acceptLanguage: await attempt(async () =>
      (await headers()).get("accept-language"),
    ),
  });

export const getI18n = async () => i18nFor(await getLocale());
