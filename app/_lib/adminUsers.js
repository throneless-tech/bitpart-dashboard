import { prisma } from "@/lib/prisma";
import { adminUsernames, isAdminUsername } from "@/app/_lib/admin-list";
import { botLimit } from "@/app/_lib/botLimit";
import { emailBucket, mfaBucket } from "@/app/_lib/dbGauges";
import {
  PLACEHOLDER_DOMAIN,
  isPlaceholderEmail,
  realEmail,
} from "@/app/_lib/placeholderEmail";

export const PAGE_SIZE = 25;

export const MAX_RECIPIENTS = 1000;

const SORTS = {
  username: (dir) => [{ username: dir }],
  created: (dir) => [{ createdAt: dir }],
  lastLogin: (dir) => [{ lastLoginAt: { sort: dir, nulls: "last" } }],
  bots: (dir) => [{ bots: { _count: dir } }, { username: "asc" }],
};

const placeholder = { email: { endsWith: PLACEHOLDER_DOMAIN } };
const hasTotp = { twoFactor: { is: { verified: true } } };
const hasEmailCodes = {
  emailOtpEnabled: true,
  emailVerified: true,
  NOT: placeholder,
};

const EMAIL_FILTERS = {
  none: placeholder,
  confirmed: { emailVerified: true, NOT: placeholder },
  unconfirmed: { emailVerified: false, NOT: placeholder },
};

const MFA_FILTERS = {
  none: { NOT: [hasTotp, hasEmailCodes] },
  totp: { AND: [hasTotp, { NOT: hasEmailCodes }] },
  email: { AND: [hasEmailCodes, { NOT: hasTotp }] },
  both: { AND: [hasTotp, hasEmailCodes] },
};

const YES_NO = (yes, no) => ({ yes, no });

const PASSKEY_FILTERS = YES_NO(
  { passkeys: { some: {} } },
  { passkeys: { none: {} } },
);
const BOT_FILTERS = YES_NO({ bots: { some: {} } }, { bots: { none: {} } });

const param = (params, name) => {
  const value = params?.[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() || "";
};

export const usersQuery = (params = {}) => {
  const q = param(params, "q");
  const sort = SORTS[param(params, "sort")] ? param(params, "sort") : "created";
  const dir = param(params, "dir") === "asc" ? "asc" : "desc";
  const page = Math.max(1, Number.parseInt(param(params, "page"), 10) || 1);
  const and = [];

  if (q) {
    and.push({
      OR: [
        { username: { contains: q, mode: "insensitive" } },
        {
          AND: [
            { email: { contains: q, mode: "insensitive" } },
            { NOT: placeholder },
          ],
        },
      ],
    });
  }

  const filters = [
    [EMAIL_FILTERS, "email"],
    [MFA_FILTERS, "mfa"],
    [PASSKEY_FILTERS, "passkey"],
    [BOT_FILTERS, "bots"],
  ];

  for (const [options, name] of filters) {
    const filter = options[param(params, name)];
    if (filter) and.push(filter);
  }

  const admin = param(params, "admin");
  if (admin === "yes") and.push({ username: { in: adminUsernames() } });
  if (admin === "no") and.push({ username: { notIn: adminUsernames() } });

  return {
    where: and.length ? { AND: and } : {},
    orderBy: SORTS[sort](dir),
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    page,
    sort,
    dir,
  };
};

const userSelect = {
  id: true,
  username: true,
  email: true,
  emailVerified: true,
  emailOtpEnabled: true,
  maxBots: true,
  createdAt: true,
  lastLoginAt: true,
  twoFactor: { select: { verified: true } },
  _count: { select: { passkeys: true, bots: true } },
};

export const userRow = (user) => ({
  id: user.id,
  username: user.username,
  email: realEmail(user),
  emailState: emailBucket(user),
  mfa: mfaBucket(user),
  passkeys: user._count?.passkeys ?? 0,
  bots: user._count?.bots ?? 0,
  botLimit: botLimit(user),
  customLimit: user.maxBots !== null && user.maxBots !== undefined,
  createdAt: user.createdAt,
  lastLoginAt: user.lastLoginAt,
  isAdmin: isAdminUsername(user.username),
});

export const listUsers = async (params) => {
  const { where, orderBy, skip, take, page, sort, dir } = usersQuery(params);
  const [users, total] = await Promise.all([
    prisma.user.findMany({ where, orderBy, skip, take, select: userSelect }),
    prisma.user.count({ where }),
  ]);

  return {
    users: users.map(userRow),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    sort,
    dir,
  };
};

export const canReceiveAdminEmail = (user) =>
  !!user?.emailVerified && !!user?.email && !isPlaceholderEmail(user.email);

export const splitRecipients = (users) => ({
  recipients: users.filter(canReceiveAdminEmail),
  skipped: users.filter((user) => !canReceiveAdminEmail(user)).length,
});

const AUDIT_PAGE_SIZE = PAGE_SIZE;

export const auditQuery = (params = {}) => {
  const page = Math.max(1, Number.parseInt(param(params, "page"), 10) || 1);
  const where = {};

  if (param(params, "adminId")) where.adminId = param(params, "adminId");
  if (param(params, "action")) where.action = param(params, "action");
  if (param(params, "targetType")) {
    where.targetType = param(params, "targetType");
  }
  if (param(params, "q")) {
    where.targetId = { contains: param(params, "q"), mode: "insensitive" };
  }

  return {
    where,
    orderBy: [{ createdAt: "desc" }],
    skip: (page - 1) * AUDIT_PAGE_SIZE,
    take: AUDIT_PAGE_SIZE,
    page,
  };
};

export const listAudit = async (params) => {
  const { where, orderBy, skip, take, page } = auditQuery(params);
  const [entries, total, actions, targetTypes, adminIds] = await Promise.all([
    prisma.adminAuditLog.findMany({ where, orderBy, skip, take }),
    prisma.adminAuditLog.count({ where }),
    prisma.adminAuditLog.findMany({
      distinct: ["action"],
      select: { action: true },
      orderBy: { action: "asc" },
    }),
    prisma.adminAuditLog.findMany({
      distinct: ["targetType"],
      select: { targetType: true },
      where: { targetType: { not: null } },
      orderBy: { targetType: "asc" },
    }),
    prisma.adminAuditLog.findMany({
      distinct: ["adminId"],
      select: { adminId: true },
    }),
  ]);

  const admins = await prisma.user.findMany({
    where: { id: { in: adminIds.map((a) => a.adminId) } },
    select: { id: true, username: true },
    orderBy: { username: "asc" },
  });
  const names = Object.fromEntries(admins.map((a) => [a.id, a.username]));

  return {
    entries: entries.map((entry) => ({
      ...entry,
      adminUsername: names[entry.adminId] ?? entry.adminId,
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE)),
    actions: actions.map((a) => a.action),
    targetTypes: targetTypes.map((t) => t.targetType),
    admins,
  };
};
