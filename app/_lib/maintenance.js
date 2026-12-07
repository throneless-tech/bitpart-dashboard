import { APIError, createAuthMiddleware } from "better-auth/api";
import { prisma } from "@/lib/prisma";
import { isAdminUsername } from "@/app/_lib/admin-list";
import { errorFields, logger } from "@/app/_lib/logger";

const CACHE_MS = 10 * 1000;

let cached = { at: 0, value: false };

export const isMaintenanceOn = async ({ fresh = false } = {}) => {
  if (!fresh && Date.now() - cached.at < CACHE_MS) {
    return cached.value;
  }

  try {
    const state = await prisma.state.findUnique({
      where: { name: "default" },
      select: { maintenance: true },
    });
    cached = { at: Date.now(), value: !!state?.maintenance };
  } catch (error) {
    logger.warn(errorFields(error), "could not read maintenance mode");
    cached = { ...cached, at: Date.now() };
  }

  return cached.value;
};

export const setMaintenance = async (on) => {
  await prisma.state.upsert({
    where: { name: "default" },
    update: { maintenance: !!on },
    create: { name: "default", maintenance: !!on },
  });
  cached = { at: Date.now(), value: !!on };
};

export const resetMaintenanceCache = () => {
  cached = { at: 0, value: false };
};

// only the login page itself stays open, so admins can still get in. the
// login page that middleware sends logged-out visitors to carries ?next=.
export const maintenanceAllowsPath = (url) => {
  const parsed = new URL(url || "/", "http://dashboard");
  return parsed.pathname === "/login" && !parsed.searchParams.has("next");
};

export const maintenanceBlocks = ({ maintenance, session, url }) =>
  !!maintenance && !session?.user?.isAdmin && !maintenanceAllowsPath(url);

const LOGIN_PATHS = [
  "/sign-in/email",
  "/sign-in/username",
  "/two-factor/verify-totp",
  "/two-factor/verify-otp",
  "/two-factor/verify-backup-code",
  "/passkey/verify-authentication",
];

export const MAINTENANCE_ERROR = "MAINTENANCE";

// during maintenance only admins may finish logging in
export const maintenanceGuard = () => ({
  id: "bitpart-maintenance",
  hooks: {
    after: [
      {
        matcher: (ctx) => LOGIN_PATHS.includes(ctx.path),
        handler: createAuthMiddleware(async (ctx) => {
          const returned = ctx.context.returned;
          const user = returned?.user;

          if (!user || returned instanceof Error) return;
          if (isAdminUsername(user.username)) return;
          if (!(await isMaintenanceOn())) return;

          const token = returned.token ?? returned.session?.token;
          if (token) {
            await ctx.context.internalAdapter.deleteSession(token);
          }

          throw new APIError("FORBIDDEN", {
            code: MAINTENANCE_ERROR,
            message: "The dashboard is under maintenance.",
          });
        }),
      },
    ],
  },
});
