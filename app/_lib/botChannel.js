import { prisma } from "@/lib/prisma";
import { linkChannelBitpart } from "@/app/_actions/createBot";
import { sendBitpartMessage } from "@/app/_lib/bitpart";
import { recordBotEvent } from "@/app/_lib/events";

export const relinkSignal = async (bot) => {
  const channelLink = await linkChannelBitpart(
    bot.bitpartId,
    bot.instance,
    bot.botName,
  );

  if (channelLink?.message_type === "Error") {
    recordBotEvent({
      event: "relinked",
      botType: bot.botType,
      botId: bot.bitpartId,
      outcome: "error",
    });
    throw new Error(channelLink.data.response);
  }

  const qrLink = channelLink.data.response;

  await prisma.bot.update({
    where: { id: bot.id, creatorId: bot.creatorId },
    data: { qrLink },
  });

  recordBotEvent({
    event: "relinked",
    botType: bot.botType,
    botId: bot.bitpartId,
  });

  return { qr: qrLink };
};

export const unlinkSignal = async (bot) => {
  const response = await sendBitpartMessage(bot.instance, {
    message_type: "DeleteChannel",
    data: { id: "signal", bot_id: bot.bitpartId },
  });

  if (response?.message_type === "Error") {
    recordBotEvent({
      event: "unlinked",
      botType: bot.botType,
      botId: bot.bitpartId,
      outcome: "error",
    });
    throw new Error(
      typeof response.data?.response === "string"
        ? response.data.response
        : "Bitpart couldn't remove the Signal channel.",
    );
  }

  await prisma.bot.update({
    where: { id: bot.id },
    data: { lastLinkStatus: "unlinked", qrLink: "" },
  });

  recordBotEvent({
    event: "unlinked",
    botType: bot.botType,
    botId: bot.bitpartId,
  });

  return response;
};
