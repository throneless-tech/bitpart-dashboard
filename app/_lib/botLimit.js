import { MAX_BOTS } from "@/app/constants";

export const botLimit = (user) => user?.maxBots ?? MAX_BOTS;
