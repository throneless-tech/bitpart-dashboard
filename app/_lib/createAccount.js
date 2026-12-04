import { prisma } from "@/lib/prisma";
import { betterAuthServer } from "@/auth";
import { collectAuthMail, sendAuthMail } from "@/app/_lib/authMail";
import { newPlaceholderEmail } from "@/app/_lib/placeholderEmail";

export const accountExists = async (username, email) =>
  !!(await prisma.user.findFirst({
    where: {
      OR: [
        { username },
        ...(email
          ? [
              { email: { equals: email, mode: "insensitive" } },
              { pendingEmail: { equals: email, mode: "insensitive" } },
            ]
          : []),
      ],
    },
    select: { id: true },
  }));

export const createAccount = async ({ username, email, password }) => {
  const { user } = await betterAuthServer.api.signUpEmail({
    body: {
      email: email ?? newPlaceholderEmail(),
      password,
      name: username,
      username,
    },
  });

  return user;
};

export const sendConfirmation = async (email) => {
  const { mail } = await collectAuthMail(() =>
    betterAuthServer.api.sendVerificationEmail({ body: { email } }),
  );

  return sendAuthMail(mail);
};
