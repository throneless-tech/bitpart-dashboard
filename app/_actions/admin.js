"use server";
import { t } from "@lingui/core/macro";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { betterAuthServer } from "@/auth";
import { traceAction } from "@/app/_lib/otel";
import { getI18n } from "@/app/_i18n/server";
import { errorFields, logger } from "@/app/_lib/logger";
import { recordAdminAction, requireAdmin } from "@/app/_lib/admin";
import { collectAuthMail, sendAuthMail } from "@/app/_lib/authMail";
import { clearMailThrottle, clearResetTokens } from "@/app/_lib/mailThrottle";
import { sendPasswordChangedNotice } from "@/app/_lib/accountEmails";
import { sendMail } from "@/app/_lib/mail";
import { emailInUse, isValidEmail } from "@/app/_lib/emailInUse";
import {
  isPlaceholderEmail,
  newPlaceholderEmail,
  realEmail,
} from "@/app/_lib/placeholderEmail";
import {
  MIN_PASSWORD_LENGTH,
  passwordLengthMessage,
  signupSchema,
} from "@/app/_lib/definitions";
import {
  MAX_RECIPIENTS,
  canReceiveAdminEmail,
  splitRecipients,
  userRow,
} from "@/app/_lib/adminUsers";
import { BOT_ROW_SELECT, botRow } from "@/app/_lib/adminBots";
import {
  CHECK_BOT_SELECT,
  checkBot,
  pollerSettings,
} from "@/app/_lib/botAlerts";
import { relinkSignal, unlinkSignal } from "@/app/_lib/botChannel";
import { resaveBot } from "@/app/_lib/resaveBot";
import { validateTemplate } from "@/app/_lib/adminTemplates";
import { setMaintenance } from "@/app/_lib/maintenance";
import { isAdminUsername } from "@/app/_lib/admin-list";
import { removeBot } from "@/app/_lib/botDeletion";
import {
  accountExists,
  createAccount,
  sendConfirmation,
} from "@/app/_lib/createAccount";
import { recordBotEvent } from "@/app/_lib/events";
import { createPasscode } from "./formatBot";

const NOT_FOUND = { error: "That user no longer exists." };

const findUser = (userId) =>
  typeof userId === "string" && userId
    ? prisma.user.findUnique({
        where: { id: userId },
        include: {
          twoFactor: { select: { verified: true } },
          _count: { select: { passkeys: true, bots: true } },
        },
      })
    : null;

const audit = (admin, action, user, details) =>
  recordAdminAction({
    admin,
    action,
    targetType: "user",
    targetId: user.id,
    details,
  });

const trySend = async (label, send) => {
  try {
    return (await send()) !== false;
  } catch (error) {
    logger.warn({ email_kind: label, ...errorFields(error) }, "email not sent");
    return false;
  }
};

const sendVerification = async (user, email) => {
  await clearMailThrottle("verify-email", user.id);

  return trySend("verify", async () => {
    const { mail } = await collectAuthMail(() =>
      betterAuthServer.api.sendVerificationEmail({ body: { email } }),
    );
    return sendAuthMail(mail);
  });
};

const emailCodesOff = async (user) => {
  if (!user.emailOtpEnabled) {
    return false;
  }

  if (user.twoFactor?.verified) {
    await prisma.user.update({
      where: { id: user.id },
      data: { emailOtpEnabled: false },
    });
  } else {
    await prisma.$transaction([
      prisma.twoFactor.deleteMany({ where: { userId: user.id } }),
      prisma.user.update({
        where: { id: user.id },
        data: { emailOtpEnabled: false, twoFactorEnabled: false },
      }),
    ]);
  }

  return true;
};

export const adminGetUser = traceAction(
  "action.adminGetUser",
  async (userId) => {
    await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    const [passkeys, templates, grants] = await Promise.all([
      prisma.passkey.findMany({
        where: { userId: user.id },
        select: { id: true, name: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      }),
      prisma.botTemplate.findMany({
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
      prisma.botTemplateGrant.findMany({
        where: { userId: user.id },
        select: { templateId: true },
      }),
    ]);

    return {
      user: {
        ...userRow(user),
        maxBots: user.maxBots,
        emailCodes: !!user.emailOtpEnabled,
      },
      passkeys,
      templates,
      grantedTemplateIds: grants.map((g) => g.templateId),
    };
  },
);

export const adminChangeEmail = traceAction(
  "action.adminChangeEmail",
  async (userId, value) => {
    const admin = await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    const email = value?.trim().toLowerCase() || "";

    if (!isValidEmail(email) || isPlaceholderEmail(email)) {
      return { error: t(await getI18n())`Enter a valid email address.` };
    }

    if (email === realEmail(user)?.toLowerCase()) {
      return {
        error: t(await getI18n())`This is already their email address.`,
      };
    }

    if (await emailInUse(email, user.id)) {
      return {
        error: t(await getI18n())`This email address is already in use.`,
      };
    }

    const codesOff = await emailCodesOff(user);

    await prisma.user.update({
      where: { id: user.id },
      data: { email, emailVerified: false, pendingEmail: null },
    });
    await clearResetTokens(user.id);

    const sent = await sendVerification(user, email);

    await audit(admin, "user.change_email", user, {
      emailCodesTurnedOff: codesOff,
      confirmationSent: sent,
    });

    return {
      success: sent
        ? "Email changed. We've sent a confirmation link to the new address."
        : "Email changed, but the confirmation link couldn't be sent.",
    };
  },
);

export const adminRemoveEmail = traceAction(
  "action.adminRemoveEmail",
  async (userId) => {
    const admin = await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    if (!realEmail(user)) {
      return { error: t(await getI18n())`They don't have an email address.` };
    }

    const codesOff = await emailCodesOff(user);

    await prisma.user.update({
      where: { id: user.id },
      data: {
        email: newPlaceholderEmail(),
        emailVerified: false,
        pendingEmail: null,
      },
    });
    await clearResetTokens(user.id);

    await audit(admin, "user.remove_email", user, {
      emailCodesTurnedOff: codesOff,
    });

    return { success: t(await getI18n())`Email removed.` };
  },
);

export const adminSetEmailConfirmed = traceAction(
  "action.adminSetEmailConfirmed",
  async (userId, confirmed) => {
    const admin = await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    if (!realEmail(user)) {
      return { error: t(await getI18n())`They don't have an email address.` };
    }

    const codesOff = confirmed ? false : await emailCodesOff(user);

    await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: !!confirmed },
    });

    await audit(
      admin,
      confirmed ? "user.mark_email_confirmed" : "user.mark_email_unconfirmed",
      user,
      { emailCodesTurnedOff: codesOff },
    );

    return {
      success: confirmed
        ? "Email marked as confirmed."
        : "Email marked as unconfirmed.",
    };
  },
);

export const adminResetMfa = traceAction(
  "action.adminResetMfa",
  async (userId) => {
    const admin = await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    await prisma.$transaction([
      prisma.twoFactor.deleteMany({ where: { userId: user.id } }),
      prisma.user.update({
        where: { id: user.id },
        data: { twoFactorEnabled: false, emailOtpEnabled: false },
      }),
    ]);

    await audit(admin, "user.reset_mfa", user, {
      hadTotp: !!user.twoFactor?.verified,
      hadEmailCodes: !!user.emailOtpEnabled,
    });

    return {
      success: t(
        await getI18n(),
      )`Two-step verification reset. Passkeys weren't changed.`,
    };
  },
);

export const adminRemovePasskeys = traceAction(
  "action.adminRemovePasskeys",
  async (userId, passkeyId) => {
    const admin = await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    const { count } = await prisma.passkey.deleteMany({
      where: { userId: user.id, ...(passkeyId ? { id: passkeyId } : {}) },
    });

    await audit(
      admin,
      passkeyId ? "user.remove_passkey" : "user.remove_all_passkeys",
      user,
      { removed: count, ...(passkeyId ? { passkeyId } : {}) },
    );

    return {
      success: count === 1 ? "Passkey removed." : `${count} passkeys removed.`,
    };
  },
);

export const adminSetPassword = traceAction(
  "action.adminSetPassword",
  async (userId, password) => {
    const admin = await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
      return { error: passwordLengthMessage(await getI18n()) };
    }

    const hash = await bcrypt.hash(password, 10);
    const account = await prisma.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
      select: { id: true },
    });

    await prisma.$transaction([
      account
        ? prisma.account.update({
            where: { id: account.id },
            data: { password: hash },
          })
        : prisma.account.create({
            data: {
              id: globalThis.crypto.randomUUID(),
              accountId: user.id,
              providerId: "credential",
              userId: user.id,
              password: hash,
            },
          }),
      prisma.session.deleteMany({ where: { userId: user.id } }),
    ]);
    await clearResetTokens(user.id);

    const notified = realEmail(user)
      ? await trySend("password_changed", () => sendPasswordChangedNotice(user))
      : false;

    await audit(admin, "user.set_password", user, { notified });

    return {
      success: notified
        ? "Password set. They've been logged out and emailed about it."
        : "Password set. They've been logged out.",
    };
  },
);

export const adminSendResetLink = traceAction(
  "action.adminSendResetLink",
  async (userId) => {
    const admin = await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    const email = realEmail(user);

    if (!email) {
      return { error: t(await getI18n())`They don't have an email address.` };
    }

    await clearMailThrottle("reset-password", user.id);

    const sent = await trySend("reset", async () => {
      const { mail } = await collectAuthMail(() =>
        betterAuthServer.api.requestPasswordReset({ body: { email } }),
      );
      return sendAuthMail(mail);
    });

    await audit(admin, "user.send_reset_link", user, { sent });

    return sent
      ? { success: t(await getI18n())`Password reset link sent.` }
      : { error: t(await getI18n())`The reset link couldn't be sent.` };
  },
);

export const adminEndSessions = traceAction(
  "action.adminEndSessions",
  async (userId) => {
    const admin = await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    const { count } = await prisma.session.deleteMany({
      where: { userId: user.id },
    });

    await audit(admin, "user.end_sessions", user, { ended: count });

    return { success: t(await getI18n())`Logged out of ${count} sessions.` };
  },
);

export const adminSetBotLimit = traceAction(
  "action.adminSetBotLimit",
  async (userId, value) => {
    const admin = await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    const text = String(value ?? "").trim();
    const maxBots = text === "" ? null : Number(text);

    if (maxBots !== null && (!Number.isInteger(maxBots) || maxBots < 0)) {
      return {
        error: t(
          await getI18n(),
        )`Enter a whole number of 0 or more, or leave it blank.`,
      };
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { maxBots },
    });

    await audit(admin, "user.set_bot_limit", user, {
      from: user.maxBots,
      to: maxBots,
    });

    return { success: t(await getI18n())`Bot limit saved.` };
  },
);

export const adminSetTemplateGrants = traceAction(
  "action.adminSetTemplateGrants",
  async (userId, templateIds) => {
    const admin = await requireAdmin();
    const user = await findUser(userId);

    if (!user) {
      return NOT_FOUND;
    }

    const wanted = [
      ...new Set(Array.isArray(templateIds) ? templateIds : []),
    ].filter((id) => typeof id === "string");
    const existing = await prisma.botTemplate.findMany({
      where: { id: { in: wanted } },
      select: { id: true },
    });
    const ids = existing.map((t) => t.id);

    await prisma.$transaction([
      prisma.botTemplateGrant.deleteMany({
        where: { userId: user.id, templateId: { notIn: ids } },
      }),
      prisma.botTemplateGrant.createMany({
        data: ids.map((templateId) => ({ userId: user.id, templateId })),
        skipDuplicates: true,
      }),
    ]);

    await audit(admin, "user.set_template_grants", user, { templateIds: ids });

    return { success: t(await getI18n())`Templates saved.` };
  },
);

const findRecipients = (userIds) =>
  prisma.user.findMany({
    where: { id: { in: Array.isArray(userIds) ? userIds : [] } },
    select: { id: true, username: true, email: true, emailVerified: true },
  });

export const adminPreviewEmail = traceAction(
  "action.adminPreviewEmail",
  async (userIds) => {
    await requireAdmin();
    const { recipients, skipped } = splitRecipients(
      await findRecipients(userIds),
    );

    return { recipients: recipients.length, skipped };
  },
);

const messageText = (user, body) => `Hi ${user.username},\n\n${body}`;

export const adminEmailUsers = traceAction(
  "action.adminEmailUsers",
  async ({ userIds, subject, body, test = false }) => {
    const admin = await requireAdmin();
    const cleanSubject = subject?.trim();
    const cleanBody = body?.trim();

    if (!cleanSubject || !cleanBody) {
      return { error: t(await getI18n())`Enter a subject and a message.` };
    }

    if (test) {
      if (!canReceiveAdminEmail(admin)) {
        return {
          error: t(
            await getI18n(),
          )`You need a confirmed email address to get a test.`,
        };
      }

      const sent = await trySend("admin_message", () =>
        sendMail({
          kind: "admin_message",
          to: admin.email,
          subject: `[Test] ${cleanSubject}`,
          text: messageText(admin, cleanBody),
        }),
      );

      return sent
        ? { success: t(await getI18n())`Test sent to your email address.` }
        : { error: t(await getI18n())`The test couldn't be sent.` };
    }

    const { recipients, skipped } = splitRecipients(
      await findRecipients(userIds),
    );

    if (recipients.length > MAX_RECIPIENTS) {
      return {
        error: t(
          await getI18n(),
        )`You can email at most ${MAX_RECIPIENTS} users at once.`,
      };
    }

    let sent = 0;
    let failed = 0;

    for (const user of recipients) {
      const ok = await trySend("admin_message", () =>
        sendMail({
          kind: "admin_message",
          to: user.email,
          subject: cleanSubject,
          text: messageText(user, cleanBody),
        }),
      );
      if (ok) sent++;
      else failed++;
    }

    await recordAdminAction({
      admin,
      action: "users.email",
      targetType: "users",
      targetId: null,
      details: {
        subject: cleanSubject,
        userIds: recipients.map((u) => u.id),
        sent,
        failed,
        skipped,
      },
    });

    return { sent, failed, skipped };
  },
);

const findBot = (botId) =>
  typeof botId === "string" && botId
    ? prisma.bot.findUnique({ where: { id: botId } })
    : null;

const BOT_NOT_FOUND = { error: "That bot no longer exists." };

const auditBot = (admin, action, bot, details) =>
  recordAdminAction({
    admin,
    action,
    targetType: "bot",
    targetId: bot.id,
    details: { bitpartId: bot.bitpartId, ownerId: bot.creatorId, ...details },
  });

const failed = (error) => ({
  error: error?.message || "Bitpart couldn't be reached.",
});

export const adminCheckBot = traceAction(
  "action.adminCheckBot",
  async (botId) => {
    await requireAdmin();
    const bot = await prisma.bot.findUnique({
      where: { id: typeof botId === "string" ? botId : "" },
      select: CHECK_BOT_SELECT,
    });

    if (!bot) {
      return BOT_NOT_FOUND;
    }

    await checkBot(bot, { cooldownMs: pollerSettings().cooldownMs });

    const updated = await prisma.bot.findUnique({
      where: { id: bot.id },
      select: BOT_ROW_SELECT,
    });

    return { bot: botRow(updated) };
  },
);

export const adminResaveBot = traceAction(
  "action.adminResaveBot",
  async (botId) => {
    const admin = await requireAdmin();
    const bot = await findBot(botId);

    if (!bot) {
      return BOT_NOT_FOUND;
    }

    try {
      await resaveBot(bot);
    } catch (error) {
      recordBotEvent({
        event: "resaved",
        botType: bot.botType,
        botId: bot.bitpartId,
        outcome: "error",
      });
      return failed(error);
    }

    recordBotEvent({
      event: "resaved",
      botType: bot.botType,
      botId: bot.bitpartId,
    });
    await auditBot(admin, "bot.resave", bot);

    return { success: t(await getI18n())`Bot re-saved to bitpart.` };
  },
);

export const adminGeneratePasscode = traceAction(
  "action.adminGeneratePasscode",
  async () => {
    await requireAdmin();
    return { passcode: await createPasscode() };
  },
);

export const adminSetPasscode = traceAction(
  "action.adminSetPasscode",
  async (botId, value) => {
    const admin = await requireAdmin();
    const bot = await findBot(botId);

    if (!bot) {
      return BOT_NOT_FOUND;
    }

    const passcode = value?.trim().toUpperCase() ?? "";

    if (!/^[A-Z0-9]{4,32}$/.test(passcode)) {
      return { error: t(await getI18n())`Use 4 to 32 letters and numbers.` };
    }

    try {
      await resaveBot(bot, { passcode });
    } catch (error) {
      return failed(error);
    }

    await prisma.bot.update({ where: { id: bot.id }, data: { passcode } });
    await auditBot(admin, "bot.set_passcode", bot);

    return {
      success: t(await getI18n())`Admin code changed and the bot re-saved.`,
    };
  },
);

export const adminUnlinkBot = traceAction(
  "action.adminUnlinkBot",
  async (botId) => {
    const admin = await requireAdmin();
    const bot = await findBot(botId);

    if (!bot) {
      return BOT_NOT_FOUND;
    }

    try {
      await unlinkSignal(bot);
    } catch (error) {
      return failed(error);
    }

    await auditBot(admin, "bot.unlink", bot);

    return {
      success: t(
        await getI18n(),
      )`Unlinked. The phone still lists the linked device until it's removed in Signal's settings.`,
    };
  },
);

export const adminRelinkBot = traceAction(
  "action.adminRelinkBot",
  async (botId) => {
    const admin = await requireAdmin();
    const bot = await findBot(botId);

    if (!bot) {
      return BOT_NOT_FOUND;
    }

    try {
      const { qr } = await relinkSignal(bot);
      await auditBot(admin, "bot.relink", bot);
      return { qr };
    } catch (error) {
      return failed(error);
    }
  },
);

const TEMPLATE_NOT_FOUND = { error: "That template no longer exists." };

const templateInput = ({ name, description, csml } = {}) => ({
  name: typeof name === "string" ? name.trim() : "",
  description:
    typeof description === "string" && description.trim()
      ? description.trim()
      : null,
  csml: typeof csml === "string" ? csml : "",
});

const checkTemplate = async (input, templateId) => {
  if (!input.name) {
    return { error: t(await getI18n())`Enter a name.` };
  }

  if (input.name.length > 100) {
    return { error: t(await getI18n())`Use a name of at most 100 characters.` };
  }

  if (input.description && input.description.length > 500) {
    return {
      error: t(await getI18n())`Use a description of at most 500 characters.`,
    };
  }

  if (!input.csml.trim()) {
    return { error: t(await getI18n())`Enter the CSML.` };
  }

  const taken = await prisma.botTemplate.findFirst({
    where: {
      name: { equals: input.name, mode: "insensitive" },
      ...(templateId ? { id: { not: templateId } } : {}),
    },
    select: { id: true },
  });

  if (taken) {
    return {
      error: t(await getI18n())`A template with this name already exists.`,
    };
  }

  const validation = await validateTemplate(input.csml);

  return validation.ok
    ? null
    : {
        error: t(
          await getI18n(),
        )`Bitpart rejected the CSML: ${validation.error}`,
      };
};

export const adminGetTemplate = traceAction(
  "action.adminGetTemplate",
  async (templateId) => {
    await requireAdmin();
    const template = await prisma.botTemplate.findUnique({
      where: { id: typeof templateId === "string" ? templateId : "" },
      include: {
        grants: {
          select: { user: { select: { id: true, username: true } } },
        },
        _count: { select: { bots: true } },
      },
    });

    if (!template) {
      return TEMPLATE_NOT_FOUND;
    }

    return {
      template: {
        id: template.id,
        name: template.name,
        description: template.description,
        csml: template.csml,
        bots: template._count.bots,
        users: template.grants.map((g) => g.user),
      },
    };
  },
);

export const adminSaveTemplate = traceAction(
  "action.adminSaveTemplate",
  async (templateId, values) => {
    const admin = await requireAdmin();
    const input = templateInput(values);
    const existing = templateId
      ? await prisma.botTemplate.findUnique({ where: { id: templateId } })
      : null;

    if (templateId && !existing) {
      return TEMPLATE_NOT_FOUND;
    }

    const invalid = await checkTemplate(input, templateId);

    if (invalid) {
      return invalid;
    }

    const template = existing
      ? await prisma.botTemplate.update({
          where: { id: existing.id },
          data: input,
        })
      : await prisma.botTemplate.create({
          data: { ...input, createdById: admin.id },
        });

    await recordAdminAction({
      admin,
      action: existing ? "template.update" : "template.create",
      targetType: "template",
      targetId: template.id,
      details: {
        name: template.name,
        csmlChanged: existing ? existing.csml !== input.csml : true,
      },
    });

    return {
      success: existing
        ? "Template saved. Existing bots keep their old flow until they're re-saved."
        : "Template created.",
      id: template.id,
    };
  },
);

export const adminDeleteTemplate = traceAction(
  "action.adminDeleteTemplate",
  async (templateId) => {
    const admin = await requireAdmin();
    const template = await prisma.botTemplate.findUnique({
      where: { id: typeof templateId === "string" ? templateId : "" },
      include: { _count: { select: { bots: true } } },
    });

    if (!template) {
      return TEMPLATE_NOT_FOUND;
    }

    if (template._count.bots) {
      return {
        error: t(
          await getI18n(),
        )`${template._count.bots} bots use this template. Delete them first.`,
      };
    }

    await prisma.botTemplate.delete({ where: { id: template.id } });

    await recordAdminAction({
      admin,
      action: "template.delete",
      targetType: "template",
      targetId: template.id,
      details: { name: template.name },
    });

    return { success: t(await getI18n())`Template deleted.` };
  },
);

export const adminFindUsers = traceAction(
  "action.adminFindUsers",
  async (query) => {
    await requireAdmin();
    const q = typeof query === "string" ? query.trim() : "";

    if (!q) {
      return { users: [] };
    }

    const users = await prisma.user.findMany({
      where: { username: { contains: q, mode: "insensitive" } },
      select: { id: true, username: true },
      orderBy: { username: "asc" },
      take: 20,
    });

    return { users };
  },
);

export const adminSetTemplateUsers = traceAction(
  "action.adminSetTemplateUsers",
  async (templateId, userIds) => {
    const admin = await requireAdmin();
    const template = await prisma.botTemplate.findUnique({
      where: { id: typeof templateId === "string" ? templateId : "" },
      select: { id: true, name: true },
    });

    if (!template) {
      return TEMPLATE_NOT_FOUND;
    }

    const wanted = [...new Set(Array.isArray(userIds) ? userIds : [])].filter(
      (id) => typeof id === "string",
    );
    const users = await prisma.user.findMany({
      where: { id: { in: wanted } },
      select: { id: true },
    });
    const ids = users.map((u) => u.id);

    await prisma.$transaction([
      prisma.botTemplateGrant.deleteMany({
        where: { templateId: template.id, userId: { notIn: ids } },
      }),
      prisma.botTemplateGrant.createMany({
        data: ids.map((userId) => ({ userId, templateId: template.id })),
        skipDuplicates: true,
      }),
    ]);

    await recordAdminAction({
      admin,
      action: "template.set_users",
      targetType: "template",
      targetId: template.id,
      details: { userIds: ids },
    });

    return { success: t(await getI18n())`Users saved.` };
  },
);

const MAX_DELETE = 100;

const randomPassword = () =>
  Buffer.from(globalThis.crypto.getRandomValues(new Uint8Array(48))).toString(
    "base64url",
  );

export const adminCreateUser = traceAction(
  "action.adminCreateUser",
  async ({
    username,
    email,
    emailConfirmed = false,
    passwordMode,
    password,
    passwordConfirm,
  } = {}) => {
    const admin = await requireAdmin();
    const name = typeof username === "string" ? username : "";
    const address =
      typeof email === "string" ? email.trim().toLowerCase() || null : null;
    const sendLink = passwordMode === "link";

    try {
      await signupSchema(await getI18n()).validate({
        username: name,
        password: sendLink ? "x".repeat(MIN_PASSWORD_LENGTH) : password,
      });
    } catch (error) {
      return { error: { [error.path ?? "general"]: error.message } };
    }

    if (address && (!isValidEmail(address) || isPlaceholderEmail(address))) {
      return {
        error: { email: t(await getI18n())`Enter a valid email address.` },
      };
    }

    if (sendLink && !address) {
      return {
        error: {
          general: t(
            await getI18n(),
          )`Add an email address to send a reset link, or set a password.`,
        },
      };
    }

    if (!sendLink && password !== passwordConfirm) {
      return {
        error: { passwordConfirm: t(await getI18n())`Passwords do not match.` },
      };
    }

    if (await accountExists(name, address)) {
      return {
        error: {
          username: t(
            await getI18n(),
          )`A user with this username or email already exists.`,
        },
      };
    }

    const user = await createAccount({
      username: name,
      email: address,
      password: sendLink ? randomPassword() : password,
    });

    const confirmed = !!address && !!emailConfirmed;

    if (confirmed) {
      await prisma.user.update({
        where: { id: user.id },
        data: { emailVerified: true },
      });
    }

    const confirmationSent =
      address && !confirmed
        ? await trySend("verify", () => sendConfirmation(address))
        : false;

    const resetSent = sendLink
      ? await trySend("reset", async () => {
          const { mail } = await collectAuthMail(() =>
            betterAuthServer.api.requestPasswordReset({
              body: { email: address },
            }),
          );
          return sendAuthMail(mail);
        })
      : false;

    await recordAdminAction({
      admin,
      action: "user.create",
      targetType: "user",
      targetId: user.id,
      details: {
        username: name,
        hasEmail: !!address,
        emailConfirmed: confirmed,
        passwordMode: sendLink ? "reset_link" : "set",
        confirmationSent,
        resetSent,
      },
    });

    const notes = [
      confirmationSent ? "a confirmation link was sent" : null,
      resetSent ? "a password reset link was sent" : null,
      sendLink && !resetSent ? "the reset link couldn't be sent" : null,
    ].filter(Boolean);

    return {
      success: t(
        await getI18n(),
      )`User ${name} created${notes.length ? `; ${notes.join(", ")}` : ""}.`,
      id: user.id,
    };
  },
);

const deletionTargets = (userIds) =>
  prisma.user.findMany({
    where: {
      id: { in: [...new Set(Array.isArray(userIds) ? userIds : [])] },
    },
    select: {
      id: true,
      username: true,
      bots: {
        select: {
          id: true,
          bitpartId: true,
          botType: true,
          instance: true,
          creatorId: true,
        },
      },
    },
    orderBy: { username: "asc" },
  });

const deleteRefusal = (admin, user) =>
  user.id === admin.id
    ? "You can't delete yourself."
    : isAdminUsername(user.username)
      ? "Admins can't be deleted. Remove them from BITPART_ADMINS first."
      : null;

export const adminPreviewDeleteUsers = traceAction(
  "action.adminPreviewDeleteUsers",
  async (userIds) => {
    const admin = await requireAdmin();
    const users = await deletionTargets(userIds);

    return {
      users: users.map((user) => ({
        id: user.id,
        username: user.username,
        bots: user.bots.length,
        refused: deleteRefusal(admin, user),
      })),
    };
  },
);

export const adminDeleteUsers = traceAction(
  "action.adminDeleteUsers",
  async (userIds) => {
    const admin = await requireAdmin();

    if (!Array.isArray(userIds) || !userIds.length) {
      return { error: t(await getI18n())`Choose some users to delete.` };
    }

    if (userIds.length > MAX_DELETE) {
      return {
        error: t(
          await getI18n(),
        )`You can delete at most ${MAX_DELETE} users at once.`,
      };
    }

    const results = [];

    for (const user of await deletionTargets(userIds)) {
      const refused = deleteRefusal(admin, user);

      if (refused) {
        results.push({
          id: user.id,
          username: user.username,
          ok: false,
          error: refused,
        });
        continue;
      }

      let removed = 0;
      let failure = null;

      for (const bot of user.bots) {
        try {
          await removeBot(bot);
          recordBotEvent({
            event: "deleted",
            botType: bot.botType,
            botId: bot.bitpartId,
            userId: user.id,
          });
          removed++;
        } catch (error) {
          recordBotEvent({
            event: "deleted",
            botType: bot.botType,
            botId: bot.bitpartId,
            userId: user.id,
            outcome: "error",
          });
          failure = `Couldn't delete the bot ${bot.bitpartId}: ${error?.message ?? "bitpart error"}`;
          break;
        }
      }

      if (!failure) {
        await prisma.user.delete({ where: { id: user.id } });
      }

      await recordAdminAction({
        admin,
        action: failure ? "user.delete_failed" : "user.delete",
        targetType: "user",
        targetId: user.id,
        details: {
          username: user.username,
          bots: user.bots.length,
          botsDeleted: removed,
        },
      });

      results.push(
        failure
          ? {
              id: user.id,
              username: user.username,
              ok: false,
              error: failure,
              botsDeleted: removed,
            }
          : {
              id: user.id,
              username: user.username,
              ok: true,
              botsDeleted: removed,
            },
      );
    }

    return { results };
  },
);

const MAX_BULK = 100;

const bulkIds = (ids) =>
  Array.isArray(ids)
    ? [...new Set(ids.filter((id) => typeof id === "string" && id))]
    : [];

const bulkLimit = (ids) =>
  !ids.length
    ? { error: "Choose some first." }
    : ids.length > MAX_BULK
      ? { error: `You can do at most ${MAX_BULK} at once.` }
      : null;

const inBatches = async (items, size, run) => {
  const results = [];
  for (let i = 0; i < items.length; i += size) {
    results.push(...(await Promise.all(items.slice(i, i + size).map(run))));
  }
  return results;
};

export const adminDeleteBots = traceAction(
  "action.adminDeleteBots",
  async (botIds) => {
    const admin = await requireAdmin();
    const ids = bulkIds(botIds);
    const refused = bulkLimit(ids);

    if (refused) {
      return refused;
    }

    const bots = await prisma.bot.findMany({ where: { id: { in: ids } } });
    const results = [];

    for (const bot of bots) {
      const event = {
        event: "deleted",
        botType: bot.botType,
        botId: bot.bitpartId,
        userId: bot.creatorId,
      };

      try {
        await removeBot(bot);
      } catch (error) {
        recordBotEvent({ ...event, outcome: "error" });
        results.push({
          id: bot.id,
          botName: bot.botName,
          ok: false,
          error: failed(error).error,
        });
        continue;
      }

      recordBotEvent(event);
      await auditBot(admin, "bot.delete", bot);
      results.push({ id: bot.id, botName: bot.botName, ok: true });
    }

    return { results };
  },
);

export const adminCheckBots = traceAction(
  "action.adminCheckBots",
  async (botIds) => {
    await requireAdmin();
    const ids = bulkIds(botIds);
    const refused = bulkLimit(ids);

    if (refused) {
      return refused;
    }

    const bots = await prisma.bot.findMany({
      where: { id: { in: ids } },
      select: CHECK_BOT_SELECT,
    });
    const { cooldownMs } = pollerSettings();

    await inBatches(bots, 4, async (bot) => {
      try {
        await checkBot(bot, { cooldownMs });
      } catch (error) {
        logger.error(
          { bot_id: bot.bitpartId, ...errorFields(error) },
          "admin check failed",
        );
      }
    });

    const updated = await prisma.bot.findMany({
      where: { id: { in: bots.map((b) => b.id) } },
      select: BOT_ROW_SELECT,
    });

    return { bots: updated.map((bot) => botRow(bot)) };
  },
);

export const adminResaveBots = traceAction(
  "action.adminResaveBots",
  async (botIds) => {
    const admin = await requireAdmin();
    const ids = bulkIds(botIds);
    const refused = bulkLimit(ids);

    if (refused) {
      return refused;
    }

    const bots = await prisma.bot.findMany({ where: { id: { in: ids } } });
    const results = [];

    for (const bot of bots) {
      try {
        await resaveBot(bot);
        recordBotEvent({
          event: "resaved",
          botType: bot.botType,
          botId: bot.bitpartId,
        });
        await auditBot(admin, "bot.resave", bot);
        results.push({ id: bot.id, botName: bot.botName, ok: true });
      } catch (error) {
        recordBotEvent({
          event: "resaved",
          botType: bot.botType,
          botId: bot.bitpartId,
          outcome: "error",
        });
        results.push({
          id: bot.id,
          botName: bot.botName,
          ok: false,
          error: failed(error).error,
        });
      }
    }

    return { results };
  },
);

export const adminDeleteTemplates = traceAction(
  "action.adminDeleteTemplates",
  async (templateIds) => {
    const admin = await requireAdmin();
    const ids = bulkIds(templateIds);
    const refused = bulkLimit(ids);

    if (refused) {
      return refused;
    }

    const templates = await prisma.botTemplate.findMany({
      where: { id: { in: ids } },
      select: { id: true, name: true, _count: { select: { bots: true } } },
    });
    const results = [];

    for (const template of templates) {
      if (template._count.bots) {
        results.push({
          id: template.id,
          name: template.name,
          ok: false,
          error: `${template._count.bots} bots use it`,
        });
        continue;
      }

      await prisma.botTemplate.delete({ where: { id: template.id } });
      await recordAdminAction({
        admin,
        action: "template.delete",
        targetType: "template",
        targetId: template.id,
        details: { name: template.name },
      });
      results.push({ id: template.id, name: template.name, ok: true });
    }

    return { results };
  },
);

export const adminGrantTemplates = traceAction(
  "action.adminGrantTemplates",
  async (templateIds, userIds) => {
    const admin = await requireAdmin();
    const ids = bulkIds(templateIds);
    const refused = bulkLimit(ids);

    if (refused) {
      return refused;
    }

    const [templates, users] = await Promise.all([
      prisma.botTemplate.findMany({
        where: { id: { in: ids } },
        select: { id: true },
      }),
      prisma.user.findMany({
        where: { id: { in: bulkIds(userIds) } },
        select: { id: true },
      }),
    ]);

    if (!users.length) {
      return { error: t(await getI18n())`Choose some users.` };
    }

    await prisma.botTemplateGrant.createMany({
      data: templates.flatMap((t) =>
        users.map((u) => ({ templateId: t.id, userId: u.id })),
      ),
      skipDuplicates: true,
    });

    for (const template of templates) {
      await recordAdminAction({
        admin,
        action: "template.grant_users",
        targetType: "template",
        targetId: template.id,
        details: { userIds: users.map((u) => u.id) },
      });
    }

    return {
      success: t(
        await getI18n(),
      )`Gave ${users.length} users access to ${templates.length} templates.`,
    };
  },
);

export const adminSetMaintenance = traceAction(
  "action.adminSetMaintenance",
  async (on) => {
    const admin = await requireAdmin();

    await setMaintenance(!!on);
    await recordAdminAction({
      admin,
      action: on ? "maintenance.on" : "maintenance.off",
      targetType: "dashboard",
      targetId: null,
    });

    const i18n = await getI18n();
    return {
      success: on
        ? t(i18n)`Maintenance mode is on. Only admins can use the dashboard.`
        : t(i18n)`Maintenance mode is off.`,
    };
  },
);
