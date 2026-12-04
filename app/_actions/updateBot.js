"use server";
import { traceAction } from "@/app/_lib/otel";
import { recordBotEvent } from "@/app/_lib/events";

// base imports
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

// actions
import { formatCsml } from "./formatBot";
import { findBotForUser } from "@/app/_lib/botAccess";
import { recordAdminAction } from "@/app/_lib/admin";

// utils
import { escapeSpecials } from "@/app/_utils/escapeSpecials";
import { emsUrl, sendBitpartMessage } from "@/app/_lib/bitpart";

// update the bot on the bitpart server
export const updateBotBitpart = async (data, bitpartId, passcode, host) => {
  const appsEndpoint = emsUrl("ems");

  // format csml
  const formattedCsml = await formatCsml(data, passcode);

  const jsonUpdateBot = {
    message_type: "CreateBot",
    data: {
      id: bitpartId,
      apps_endpoint: appsEndpoint,
      flows: [
        {
          id: "Default",
          name: "Default",
          content: formattedCsml,
          commands: [],
        },
      ],
      default_flow: "Default",
    },
  };

  return sendBitpartMessage(host, jsonUpdateBot);
};

export const updateBot = traceAction(
  "action.updateBot",
  async (data, botId, _bitpartId, username, _passcode, _host) => {
    const access = await findBotForUser(botId, username);

    if (!access) {
      throw new Error("Not authorized to edit this bot.");
    }

    const { bitpartId, passcode, instance: host, creatorId } = access.bot;

    if (access.bot.botType === "custom" || access.bot.templateId) {
      data = {
        botType: "custom",
        templateId: access.bot.templateId,
        name: data?.name ?? access.bot.name,
      };
    } else {
      delete data.templateId;
    }
    const MAX_RETRIES = 5;
    let retries = 0;

    let result;
    while (retries < MAX_RETRIES) {
      try {
        result = await prisma.$transaction(
          async (tx) => {
            delete data.csv; // we are not saving the codes here

            // the disappearing messages timer is only set when the bot is created
            delete data.expireTimer;
            delete data.expireTimerCustomValue;
            delete data.expireTimerCustomUnit;

            // maintained by the alert poller, not the edit form
            delete data.lastLinkStatus;
            delete data.lastSendStatus;
            delete data.challengeToken;
            delete data.lastCheckedAt;
            delete data.lastCheckOutcome;

            const formattedData = escapeSpecials(data);

            // update bot on bitpart server
            const updatedBitpartBot = await updateBotBitpart(
              formattedData,
              bitpartId,
              passcode,
              host,
            );

            if (updatedBitpartBot?.message_type === "Error") {
              throw new Error(updatedBitpartBot.data.response);
            }

            delete data.editingAsAdmin;
            delete data.ownerUsername;
            delete data.creator;
            delete data.template;

            const bot = await tx.bot.update({
              where: {
                id: botId,
                creatorId,
              },
              data: {
                ...data,
              },
            });

            return bot;
          },
          {
            isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          },
        );
        recordBotEvent({
          event: "edited",
          botType: data.botType ?? result?.botType,
          botId: bitpartId,
        });
        if (access.asAdmin) {
          await recordAdminAction({
            admin: access.user,
            action: "bot.edit",
            targetType: "bot",
            targetId: botId,
            details: { bitpartId, ownerId: creatorId },
          });
        }
        return result;
      } catch (error) {
        if (error.code === "P2034") {
          retries++;
          continue;
        }
        recordBotEvent({
          event: "edited",
          botType: data?.botType,
          botId: bitpartId,
          outcome: "error",
        });
        throw new Error(error.message);
      }
    }
  },
);
