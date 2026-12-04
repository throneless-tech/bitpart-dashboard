import { updateBotBitpart } from "@/app/_actions/updateBot";
import { escapeSpecials } from "@/app/_utils/escapeSpecials";

// the edit form submits empty inputs as "", which formatCsml expects
const asSubmitted = (bot) =>
  Object.fromEntries(
    Object.entries(bot).map(([key, value]) => [key, value ?? ""]),
  );

export const resaveBot = async (bot, { passcode = bot.passcode } = {}) => {
  const response = await updateBotBitpart(
    escapeSpecials(asSubmitted(bot)),
    bot.bitpartId,
    passcode,
    bot.instance,
  );

  if (response?.message_type === "Error") {
    throw new Error(JSON.stringify(response.data?.response));
  }

  return response;
};
