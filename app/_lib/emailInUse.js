import { prisma } from "@/lib/prisma";

// match emails case-insensitively, in case any were stored as typed
export const emailIs = (email) => ({ equals: email, mode: "insensitive" });

export const emailInUse = async (email, userId) =>
  !!(await prisma.user.findFirst({
    where: {
      id: { not: userId },
      OR: [{ email: emailIs(email) }, { pendingEmail: emailIs(email) }],
    },
    select: { id: true },
  }));

export const isValidEmail = (email) =>
  typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
