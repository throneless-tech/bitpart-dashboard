import { appUrl, countEmail, sendMail } from "@/app/_lib/mail";
import { claimMailSlot, clearResetTokens } from "@/app/_lib/mailThrottle";
import { prisma } from "@/lib/prisma";
import { realEmail } from "@/app/_lib/placeholderEmail";
import { t } from "@lingui/core/macro";
import { emailI18n } from "@/app/_i18n/email";

// send a confirmation link from better auth. user.email is the address being
// confirmed (the new one for an email change). returns false if throttled or
// there is no real address.
export const sendVerificationEmail = async ({ user, token }) => {
  const to = realEmail(user);

  if (!to) {
    countEmail("verify", "skipped");
    return false;
  }

  if (!(await claimMailSlot("verify-email", user.id))) {
    countEmail("verify", "throttled");
    return false;
  }

  const i18n = emailI18n(user);
  const username = user.username;
  const link = appUrl(`/verify-email?token=${token}`);

  await sendMail({
    kind: "verify",
    to,
    subject: t(i18n)`Confirm your Bitpart email address`,
    text: t(i18n)`Hi ${username},

Please confirm this email address for your Bitpart account by opening the link below. The link expires in 24 hours.

${link}

If you didn't ask for this, you can ignore this email.`,
  });

  return true;
};

// send a reset link from better auth. only the latest link works: older ones
// are removed, and a throttled request's token is dropped. returns false if
// throttled or there is no real address.
export const sendPasswordResetEmail = async ({ user, token }) => {
  const to = realEmail(user);

  const outcome = !to
    ? "skipped"
    : !(await claimMailSlot("reset-password", user.id))
      ? "throttled"
      : null;

  if (outcome) {
    countEmail("reset", outcome);
    await prisma.verification.deleteMany({
      where: { identifier: `reset-password:${token}` },
    });
    return false;
  }

  await clearResetTokens(user.id, token);

  const i18n = emailI18n(user);
  const username = user.username;
  const link = appUrl(`/reset-password?token=${token}`);

  await sendMail({
    kind: "reset",
    to,
    subject: t(i18n)`Reset your Bitpart password`,
    text: t(i18n)`Hi ${username},

Someone asked to reset the password for your Bitpart account. To choose a new password, open the link below. The link expires in 1 hour.

${link}

If you didn't ask for this, you can ignore this email. Your password won't change.`,
  });

  return true;
};

// how long an email sign-in code works, in minutes
export const EMAIL_CODE_MINUTES = 5;

// a sign-in code for email two-factor; callers check the address is real
// and confirmed
export const sendTwoFactorCode = async ({ user, code }) => {
  const i18n = emailI18n(user);
  const username = user.username;
  const minutes = EMAIL_CODE_MINUTES;

  return sendMail({
    kind: "sign_in_code",
    to: realEmail(user),
    subject: t(i18n)`Your Bitpart sign-in code`,
    text: t(i18n)`Hi ${username},

Your Bitpart sign-in code is ${code}. It expires in ${minutes} minutes.

If you didn't just try to log in, someone else may know your password. Change it from your settings page.`,
  });
};

export const sendEmailChangedNotice = async ({
  username,
  oldEmail,
  newEmail,
  locale,
}) => {
  const i18n = emailI18n({ locale });

  return sendMail({
    kind: "email_changed",
    to: oldEmail,
    subject: t(i18n)`Your Bitpart email address was changed`,
    text: t(i18n)`Hi ${username},

The email address on your Bitpart account was changed to ${newEmail}. This address will no longer be used for your account.

If you didn't make this change, please contact us at contact@bitp.art.`,
  });
};

const alertFooter = (i18n) => {
  const link = appUrl("/settings");
  return t(
    i18n,
  )`You're getting this because bot problem emails are turned on for your Bitpart account. You can turn them off on your settings page:

${link}`;
};

const botAlertBodies = {
  unlinked: (i18n, { bot }) => {
    const name = bot.botName;
    const link = appUrl("/my-bots");
    return {
      subject: t(
        i18n,
      )`Your Bitpart bot "${name}" is no longer linked to Signal`,
      text: t(
        i18n,
      )`Your bot "${name}" has stopped being linked to its Signal account, so it can't send or receive messages.

To fix this, open My Bots and choose "Re-link this bot" on the bot's card, then scan the QR code with Signal:

${link}`,
    };
  },
  failed: (i18n, { bot }) => {
    const name = bot.botName;
    const link = appUrl("/my-bots");
    return {
      subject: t(i18n)`Your Bitpart bot "${name}" couldn't send a message`,
      text: t(
        i18n,
      )`Your bot "${name}" failed the last time it tried to send a message on Signal.

If this keeps happening, check the bot's status on My Bots, and try re-linking it:

${link}`,
    };
  },
  challenge_required: (i18n, { bot }) => {
    const name = bot.botName;
    const link = appUrl(`/my-bots/challenge/${bot.id}`);
    return {
      subject: t(i18n)`Your Bitpart bot "${name}" needs a captcha solved`,
      text: t(
        i18n,
      )`Signal is asking your bot "${name}" to solve a captcha before it can send more messages. Until it's solved, the bot can't send messages.

Open the link below for instructions:

${link}`,
    };
  },
  rate_limited: (i18n, { bot, retryAt }) => {
    const name = bot.botName;
    const time = retryAt?.toUTCString();
    const retry = time ? t(i18n)` The bot will try again after ${time}.` : "";
    return {
      subject: t(
        i18n,
      )`Your Bitpart bot "${name}" is being rate limited by Signal`,
      text: t(
        i18n,
      )`Signal is temporarily limiting how many messages your bot "${name}" can send.${retry}

You don't need to do anything; this usually clears up by itself. If it keeps happening, the bot may be sending too many messages too quickly.`,
    };
  },
};

export const BOT_ALERT_KINDS = Object.keys(botAlertBodies);

export const sendBotAlert = async ({ user, bot, kind, retryAt }) => {
  const i18n = emailI18n(user);
  const { subject, text } = botAlertBodies[kind](i18n, { bot, retryAt });
  const username = user.username;
  const footer = alertFooter(i18n);

  return sendMail({
    kind: "bot_alert",
    to: realEmail(user),
    subject,
    text: t(i18n)`Hi ${username},

${text}

${footer}`,
  });
};

export const sendPasswordChangedNotice = async (user) => {
  const i18n = emailI18n(user);
  const username = user.username;

  return sendMail({
    kind: "password_changed",
    to: realEmail(user),
    subject: t(i18n)`Your Bitpart password was changed`,
    text: t(i18n)`Hi ${username},

The password for your Bitpart account was just changed, and you've been logged out everywhere.

If you didn't make this change, reset your password straight away from the login page, or contact us at contact@bitp.art.`,
  });
};
