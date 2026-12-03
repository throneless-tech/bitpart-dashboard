import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { canUseEmailCodes } from "@/app/_lib/mfa";
import { count } from "@/app/_lib/otel";
import { logger } from "@/app/_lib/logger";

import { isAdminUsername } from "@/app/_lib/admin-list";

export {
  adminUsernames,
  isAdminUsername,
  isReservedUsername,
} from "@/app/_lib/admin-list";

export const hasSecondFactor = (user) =>
  !!user?.twoFactor?.verified ||
  (!!user?.emailOtpEnabled && canUseEmailCodes(user)) ||
  (user?._count?.passkeys ?? 0) > 0;

export const adminState = async () => {
  const session = await auth();

  if (!session) {
    return { status: "anonymous" };
  }

  if (!isAdminUsername(session.user.name)) {
    return { status: "not_admin" };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      twoFactor: { select: { verified: true } },
      _count: { select: { passkeys: true } },
    },
  });

  if (!user || user.username !== session.user.name) {
    return { status: "not_admin" };
  }

  return { status: hasSecondFactor(user) ? "admin" : "no_mfa", user };
};

export class AdminRequiredError extends Error {}

export const requireAdmin = async () => {
  const { status, user } = await adminState();

  if (status === "anonymous") {
    redirect("/login");
  }

  if (status === "not_admin") {
    notFound();
  }

  if (status === "no_mfa") {
    throw new AdminRequiredError(
      "Set up two-step verification in Settings before using admin tools.",
    );
  }

  return user;
};

const SECRET_KEY =
  /password|token|secret|otp|passcode|captcha|qr_?link|cookie|authorization|^(backup_?)?codes?$/i;

export const auditDetails = (value) => {
  if (Array.isArray(value)) {
    return value.map(auditDetails);
  }

  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => !SECRET_KEY.test(key))
        .map(([key, v]) => [key, auditDetails(v)]),
    );
  }

  return value;
};

export const recordAdminAction = async ({
  admin,
  action,
  targetType = null,
  targetId = null,
  details,
}) => {
  const safe = details === undefined ? undefined : auditDetails(details);

  const entry = await prisma.adminAuditLog.create({
    data: {
      adminId: admin.id,
      action,
      targetType,
      targetId,
      ...(safe === undefined ? {} : { details: safe }),
    },
  });

  logger.info(
    {
      "admin.id": admin.id,
      action,
      "target.type": targetType,
      "target.id": targetId,
    },
    "admin action",
  );
  count("dashboard.admin_actions", { action });

  return entry;
};
