import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { setUpTestTelemetry } from "./otel.testing";

const mocks = vi.hoisted(() => ({
  session: null,
  user: null,
  auditCreate: vi.fn(async ({ data }) => ({ id: "log-1", ...data })),
}));

vi.mock("@/auth", () => ({ auth: async () => mocks.session }));
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findUnique: vi.fn(async () => mocks.user) },
    adminAuditLog: { create: mocks.auditCreate },
  },
}));
vi.mock("next/navigation", () => ({
  redirect: (path) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { path });
  },
  notFound: () => {
    throw Object.assign(new Error("NEXT_NOT_FOUND"), { notFound: true });
  },
}));

import { logger } from "./logger";
import {
  AdminRequiredError,
  adminUsernames,
  auditDetails,
  hasSecondFactor,
  isAdminUsername,
  isReservedUsername,
  recordAdminAction,
  requireAdmin,
} from "./admin";

const PLACEHOLDER = "0b6e6f2e-7c4e-4a43-9d0f-2f7f3b1d9b11@no-email.invalid";

const adminUser = (fields = {}) => ({
  id: "admin-1",
  username: "Root Admin",
  email: "root@mail.org",
  emailVerified: true,
  emailOtpEnabled: false,
  twoFactor: null,
  _count: { passkeys: 0 },
  ...fields,
});

beforeEach(() => {
  process.env.BITPART_ADMINS = " Root Admin, ,ops ";
  mocks.session = null;
  mocks.user = null;
});

afterEach(() => {
  delete process.env.BITPART_ADMINS;
  vi.clearAllMocks();
});

describe("the admin list", () => {
  it("is comma separated, trimmed, without empties", () => {
    expect(adminUsernames()).toEqual(["Root Admin", "ops"]);
    expect(adminUsernames("")).toEqual([]);
    expect(adminUsernames(undefined)).toEqual(expect.arrayContaining(["ops"]));
    delete process.env.BITPART_ADMINS;
    expect(adminUsernames()).toEqual([]);
  });

  it("matches usernames exactly", () => {
    expect(isAdminUsername("Root Admin")).toBe(true);
    expect(isAdminUsername("root admin")).toBe(false);
    expect(isAdminUsername("someone")).toBe(false);
    expect(isAdminUsername("")).toBe(false);
  });

  it("reserves admin usernames in any case for sign-up", () => {
    expect(isReservedUsername("root admin")).toBe(true);
    expect(isReservedUsername(" OPS ")).toBe(true);
    expect(isReservedUsername("opsy")).toBe(false);
  });
});

describe("hasSecondFactor", () => {
  it("accepts an authenticator app, email codes or a passkey", () => {
    expect(hasSecondFactor(adminUser())).toBe(false);
    expect(hasSecondFactor(adminUser({ twoFactor: { verified: false } }))).toBe(
      false,
    );
    expect(hasSecondFactor(adminUser({ twoFactor: { verified: true } }))).toBe(
      true,
    );
    expect(hasSecondFactor(adminUser({ emailOtpEnabled: true }))).toBe(true);
    expect(
      hasSecondFactor(adminUser({ emailOtpEnabled: true, email: PLACEHOLDER })),
    ).toBe(false);
    expect(hasSecondFactor(adminUser({ _count: { passkeys: 1 } }))).toBe(true);
  });
});

describe("requireAdmin", () => {
  const outcome = async () => {
    try {
      return { user: await requireAdmin() };
    } catch (error) {
      return { error };
    }
  };

  it("sends anonymous users to log in", async () => {
    expect((await outcome()).error.path).toBe("/login");
  });

  it("hides admin pages from other users", async () => {
    mocks.session = { user: { id: "u1", name: "alice" } };
    mocks.user = adminUser({ id: "u1", username: "alice" });

    expect((await outcome()).error.notFound).toBe(true);
  });

  it("refuses an admin without a second factor", async () => {
    mocks.session = { user: { id: "admin-1", name: "Root Admin" } };
    mocks.user = adminUser();

    const { error } = await outcome();
    expect(error).toBeInstanceOf(AdminRequiredError);
    expect(error.message).toMatch(/two-step verification/);
  });

  it("gives back the admin with a second factor", async () => {
    mocks.session = { user: { id: "admin-1", name: "Root Admin" } };
    mocks.user = adminUser({ _count: { passkeys: 2 } });

    expect((await outcome()).user.id).toBe("admin-1");
  });
});

describe("recordAdminAction", () => {
  let telemetry;

  beforeAll(() => {
    telemetry = setUpTestTelemetry();
  });

  it("writes the audit row, logs and counts, without secrets", async () => {
    const info = vi.spyOn(logger, "info").mockImplementation(() => {});

    await recordAdminAction({
      admin: { id: "admin-1" },
      action: "user.set_bot_limit",
      targetType: "user",
      targetId: "u1",
      details: {
        maxBots: 8,
        password: "hunter2",
        nested: { token: "t", backupCodes: ["a"], code: "123456", note: "ok" },
        list: [{ secret: "s", kept: 1 }],
      },
    });

    const { data } = mocks.auditCreate.mock.calls[0][0];
    expect(data).toEqual({
      adminId: "admin-1",
      action: "user.set_bot_limit",
      targetType: "user",
      targetId: "u1",
      details: { maxBots: 8, nested: { note: "ok" }, list: [{ kept: 1 }] },
    });
    expect(JSON.stringify(data)).not.toMatch(/hunter2|123456|"t"/);
    expect(info).toHaveBeenCalledWith(
      expect.objectContaining({
        "admin.id": "admin-1",
        action: "user.set_bot_limit",
      }),
      "admin action",
    );

    const points = (await telemetry.collect())["dashboard.admin_actions"];
    expect(points).toEqual([
      { attributes: { action: "user.set_bot_limit" }, value: 1 },
    ]);
  });

  it("keeps plain values as they are", () => {
    expect(auditDetails(5)).toBe(5);
    expect(auditDetails(null)).toBeNull();
    expect(auditDetails({ status: "ok" })).toEqual({ status: "ok" });
  });
});
