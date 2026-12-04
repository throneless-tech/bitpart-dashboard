import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { deleteFromEMS } from "@/app/_actions/ems";
import { sendBitpartMessage } from "@/app/_lib/bitpart";
import { errorFields, logger } from "@/app/_lib/logger";

const deleteBotBitpart = async (botBitpartId, host) => {
  const jsonDeleteBot = {
    message_type: "DeleteBot",
    data: {
      id: botBitpartId,
    },
  };

  return sendBitpartMessage(host, jsonDeleteBot);
};

export const removeBot = async (bot) => {
  const deletedBitpartBot = await deleteBotBitpart(bot.bitpartId, bot.instance);

  if (deletedBitpartBot?.message_type === "Error") {
    throw new Error(deletedBitpartBot.data.response);
  }

  const MAX_RETRIES = 5;
  let retries = 0;

  while (retries < MAX_RETRIES) {
    try {
      await prisma.$transaction(
        async (tx) => {
          await tx.bot.delete({
            where: {
              id: bot.id,
              creatorId: bot.creatorId,
            },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
      break;
    } catch (error) {
      if (error.code === "P2034") {
        retries++;
        continue;
      }
      throw error;
    }
  }

  if (retries === MAX_RETRIES) {
    throw new Error(
      "Failed to delete bot after repeated serialization failures.",
    );
  }

  // remove the bot's data from the EMS after the DB delete
  try {
    await deleteFromEMS(bot.bitpartId, bot.botType);
  } catch (error) {
    logger.error(
      { bot_id: bot.bitpartId, ...errorFields(error) },
      "EMS cleanup failed",
    );
  }
};
