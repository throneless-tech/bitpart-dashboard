"use server";

import { prisma } from "@/lib/prisma";
import { botLimit } from "@/app/_lib/botLimit";
import { findBotForUser } from "@/app/_lib/botAccess";

// actions
import { getUser } from "./getUser";

// the captcha token only needs to reach bitpart, never the browser
const omit = { challengeToken: true };

export const getUserBots = async (username) => {
  try {
    const user = await getUser(username);

    const [bots, grants] = await Promise.all([
      prisma.bot.findMany({
        where: {
          creatorId: user.id,
        },
        omit,
        include: { template: { select: { name: true } } },
      }),
      prisma.botTemplateGrant.findMany({
        where: { userId: user.id },
        select: {
          template: { select: { id: true, name: true, description: true } },
        },
        orderBy: { template: { name: "asc" } },
      }),
    ]);

    return {
      bots,
      user: {
        consent_agree: user.consent_agree,
        maxBots: botLimit(user),
      },
      templates: grants.map((g) => g.template),
    };
  } catch (error) {
    throw new Error(error.message);
  }
};

export const getBot = async (botId, username) => {
  const access = await findBotForUser(botId, username);

  if (!access) {
    return null;
  }

  if (!access.asAdmin) {
    return access.bot;
  }

  const { creator, ...bot } = access.bot;

  return { ...bot, editingAsAdmin: true, ownerUsername: creator?.username };
};
