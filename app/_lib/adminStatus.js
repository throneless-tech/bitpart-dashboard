import { prisma } from "@/lib/prisma";
import { isMaintenanceOn } from "@/app/_lib/maintenance";
import { bitpartInstance } from "@/app/_lib/otel";
import { sendBitpartMessage } from "@/app/_lib/bitpart";
import { pollerSettings } from "@/app/_lib/botAlerts";
import { findUsersForCounts, userBuckets } from "@/app/_lib/dbGauges";

export const BOT_TYPES = [
  "broadcast",
  "tipline",
  "helpdesk",
  "vpn",
  "esim",
  "custom",
];

export const STATUS_BUCKETS = [
  "linked",
  "unlinked",
  "failing",
  "unreachable",
  "stale",
];

export const bitpartHosts = () =>
  (process.env.BITPART_SERVER_HOSTS ?? "")
    .split(",")
    .map((host) => host.trim())
    .filter(Boolean);

export const checkServer = async (host, send = sendBitpartMessage) => {
  const started = performance.now();
  let status = "reachable";

  try {
    const response = await send(host, {
      message_type: "ListBots",
      data: { limit: 1, offset: 0 },
    });

    if (response?.message_type === "Error") {
      status = "error";
    }
  } catch (error) {
    status = error?.timedOut
      ? "timeout"
      : error?.unreachable
        ? "unreachable"
        : "error";
  }

  return {
    host,
    instance: bitpartInstance(host),
    status,
    latencyMs: Math.round(performance.now() - started),
  };
};

export const userTotals = (buckets) => {
  const totals = { total: 0, confirmedEmail: 0, mfa: 0, passkeys: 0 };

  for (const [attributes, count] of buckets) {
    totals.total += count;
    if (attributes.email === "confirmed") totals.confirmedEmail += count;
    if (attributes.mfa !== "none") totals.mfa += count;
    if (attributes.passkey === "true") totals.passkeys += count;
  }

  return totals;
};

export const botTypeOf = (bot) =>
  bot.templateId || bot.botType === "custom" ? "custom" : bot.botType;

export const botTypeCounts = (bots) => {
  const counts = Object.fromEntries(BOT_TYPES.map((type) => [type, 0]));

  for (const bot of bots) {
    const type = botTypeOf(bot);
    counts[type] = (counts[type] ?? 0) + 1;
  }

  return counts;
};

export const staleAfterMs = (intervalMs = pollerSettings().intervalMs) =>
  3 * intervalMs;

export const statusBucket = (bot, { now = Date.now(), staleMs } = {}) => {
  const checkedAt = bot.lastCheckedAt ? new Date(bot.lastCheckedAt) : null;

  if (!checkedAt || now - checkedAt.getTime() > (staleMs ?? staleAfterMs())) {
    return "stale";
  }

  if (bot.lastCheckOutcome !== "ok") {
    return "unreachable";
  }

  return ["linked", "unlinked", "failing"].includes(bot.lastLinkStatus)
    ? bot.lastLinkStatus
    : "unreachable";
};

export const statusCounts = (bots, options) => {
  const counts = Object.fromEntries(STATUS_BUCKETS.map((s) => [s, 0]));

  for (const bot of bots) {
    counts[statusBucket(bot, options)] += 1;
  }

  return counts;
};

export const lastPoll = (bots) =>
  bots.reduce((latest, bot) => {
    const at = bot.lastCheckedAt ? new Date(bot.lastCheckedAt) : null;
    return at && (!latest || at > latest) ? at : latest;
  }, null);

export const getStatus = async () => {
  const [users, bots] = await Promise.all([
    findUsersForCounts(),
    prisma.bot.findMany({
      select: {
        botType: true,
        templateId: true,
        instance: true,
        lastLinkStatus: true,
        lastCheckedAt: true,
        lastCheckOutcome: true,
      },
    }),
  ]);

  const servers = await Promise.all(
    bitpartHosts().map((host) => checkServer(host)),
  );

  return {
    servers: servers.map((server) => ({
      ...server,
      bots: bots.filter((bot) => bot.instance === server.host).length,
    })),
    users: userTotals(userBuckets(users)),
    botTypes: botTypeCounts(bots),
    botStatus: statusCounts(bots),
    totalBots: bots.length,
    lastPoll: lastPoll(bots),
    pollIntervalMs: pollerSettings().intervalMs,
    maintenance: await isMaintenanceOn({ fresh: true }),
  };
};
