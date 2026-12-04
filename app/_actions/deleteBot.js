"use server";
import { traceAction } from "@/app/_lib/otel";
import { prisma } from "@/lib/prisma";
import { getUser } from "./getUser";
import { removeBot } from "@/app/_lib/botDeletion";
import { recordBotEvent } from "@/app/_lib/events";

// botBitpartId and host are accepted for backwards compatibility with
// existing but are intentionally ignored
export const deleteBot = traceAction(
  "action.deleteBot",
  async (botId, _botBitpartId, username, _host) => {
    const user = await getUser(username);

    if (!user) {
      throw new Error("Not authorized to delete this bot.");
    }

    const bot = await prisma.bot.findFirst({
      where: {
        id: botId,
        creatorId: user.id,
      },
    });

    if (!bot) {
      throw new Error("Bot not found.");
    }

    const event = {
      event: "deleted",
      botType: bot.botType,
      botId: bot.bitpartId,
      userId: user.id,
    };

    try {
      await removeBot(bot);
    } catch (error) {
      recordBotEvent({ ...event, outcome: "error" });
      throw error;
    }

    recordBotEvent(event);
  },
);
