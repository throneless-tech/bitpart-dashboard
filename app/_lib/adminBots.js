import { prisma } from "@/lib/prisma";
import { bitpartInstance } from "@/app/_lib/otel";
import {
  BOT_TYPES,
  STATUS_BUCKETS,
  staleAfterMs,
  statusBucket,
} from "@/app/_lib/adminStatus";
import { pageCount, paging } from "@/app/_lib/paging";

const param = (params, name) => {
  const value = params?.[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() || "";
};

const SORTS = {
  name: (dir) => [{ botName: dir }],
  owner: (dir) => [{ creator: { username: dir } }, { botName: "asc" }],
  created: (dir) => [{ createdAt: dir }],
  status: (dir) => [
    { lastCheckOutcome: { sort: dir, nulls: "last" } },
    { lastLinkStatus: { sort: dir, nulls: "last" } },
    { botName: "asc" },
  ],
};

const typeFilter = (type) =>
  type === "custom"
    ? { OR: [{ templateId: { not: null } }, { botType: "custom" }] }
    : { botType: type, templateId: null };

const statusFilter = (bucket, now, staleMs) => {
  const since = new Date(now - staleMs);
  const recent = { lastCheckedAt: { gte: since } };

  if (bucket === "stale") {
    return { OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: since } }] };
  }

  if (bucket === "unreachable") {
    return {
      AND: [
        recent,
        {
          OR: [
            { lastCheckOutcome: { not: "ok" } },
            { lastCheckOutcome: null },
            { lastLinkStatus: null },
            { lastLinkStatus: { notIn: ["linked", "unlinked", "failing"] } },
          ],
        },
      ],
    };
  }

  return { AND: [recent, { lastCheckOutcome: "ok", lastLinkStatus: bucket }] };
};

export const botsQuery = (
  params = {},
  { now = Date.now(), staleMs = staleAfterMs() } = {},
) => {
  const q = param(params, "q");
  const sort = SORTS[param(params, "sort")] ? param(params, "sort") : "created";
  const dir = param(params, "dir") === "asc" ? "asc" : "desc";
  const { page, size, skip, take } = paging(params);
  const and = [];

  if (q) {
    const contains = { contains: q, mode: "insensitive" };
    and.push({
      OR: [
        { botName: contains },
        { name: contains },
        { bitpartId: contains },
        { creator: { username: contains } },
      ],
    });
  }

  const type = param(params, "type");
  if (BOT_TYPES.includes(type)) and.push(typeFilter(type));

  const instance = param(params, "instance");
  if (instance) and.push({ instance });

  const status = param(params, "status");
  if (STATUS_BUCKETS.includes(status)) {
    and.push(statusFilter(status, now, staleMs));
  }

  const owners = param(params, "owners")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (owners.length) and.push({ creatorId: { in: owners } });

  return {
    where: and.length ? { AND: and } : {},
    orderBy: SORTS[sort](dir),
    skip,
    take,
    page,
    size,
    sort,
    dir,
    owners,
  };
};

export const BOT_ROW_SELECT = {
  id: true,
  botName: true,
  name: true,
  botType: true,
  bitpartId: true,
  instance: true,
  lastLinkStatus: true,
  lastSendStatus: true,
  lastCheckedAt: true,
  lastCheckOutcome: true,
  templateId: true,
  createdAt: true,
  template: { select: { name: true } },
  creator: { select: { id: true, username: true } },
};

export const botRow = (bot, options) => ({
  id: bot.id,
  botName: bot.botName,
  name: bot.name,
  type:
    bot.templateId || bot.botType === "custom"
      ? (bot.template?.name ?? "custom")
      : bot.botType,
  custom: !!(bot.templateId || bot.botType === "custom"),
  owner: bot.creator?.username ?? null,
  ownerId: bot.creator?.id ?? null,
  instance: bitpartInstance(bot.instance),
  host: bot.instance,
  status: statusBucket(bot, options),
  lastLinkStatus: bot.lastLinkStatus,
  lastSendStatus: bot.lastSendStatus,
  lastCheckOutcome: bot.lastCheckOutcome,
  lastCheckedAt: bot.lastCheckedAt,
  createdAt: bot.createdAt,
});

export const listBots = async (params) => {
  const now = Date.now();
  const staleMs = staleAfterMs();
  const { where, orderBy, skip, take, page, size, sort, dir, owners } =
    botsQuery(params, { now, staleMs });

  const [bots, total, hosts, ownerUsers] = await Promise.all([
    prisma.bot.findMany({ where, orderBy, skip, take, select: BOT_ROW_SELECT }),
    prisma.bot.count({ where }),
    prisma.bot.findMany({
      distinct: ["instance"],
      select: { instance: true },
      orderBy: { instance: "asc" },
    }),
    owners.length
      ? prisma.user.findMany({
          where: { id: { in: owners } },
          select: { username: true },
          orderBy: { username: "asc" },
        })
      : [],
  ]);

  return {
    bots: bots.map((bot) => botRow(bot, { now, staleMs })),
    total,
    page,
    size,
    pages: pageCount(total, size),
    sort,
    dir,
    instances: hosts.map((h) => ({
      host: h.instance,
      name: bitpartInstance(h.instance),
    })),
    owners: ownerUsers.map((u) => u.username),
  };
};
