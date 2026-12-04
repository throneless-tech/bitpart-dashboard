import { prisma } from "@/lib/prisma";
import { getUser } from "@/app/_actions/getUser";
import { adminState } from "@/app/_lib/admin";

const omit = { challengeToken: true };

export const findBotForUser = async (botId, username) => {
  const user = await getUser(username);

  if (!user || typeof botId !== "string") {
    return null;
  }

  const own = await prisma.bot.findFirst({
    where: { id: botId, creatorId: user.id },
    omit,
    include: { template: { select: { name: true } } },
  });

  if (own) {
    return { bot: own, user, asAdmin: false };
  }

  const { status, user: admin } = await adminState();

  if (status !== "admin" || admin.id !== user.id) {
    return null;
  }

  const bot = await prisma.bot.findUnique({
    where: { id: botId },
    omit,
    include: {
      creator: { select: { username: true } },
      template: { select: { name: true } },
    },
  });

  return bot ? { bot, user, asAdmin: true } : null;
};
