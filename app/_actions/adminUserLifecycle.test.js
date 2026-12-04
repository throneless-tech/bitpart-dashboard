import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  users: [],
  requireAdmin: vi.fn(),
  recordAdminAction: vi.fn(),
  signUpEmail: vi.fn(),
  sendVerificationEmail: vi.fn(),
  requestPasswordReset: vi.fn(),
  removeBot: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findFirst: vi.fn(
        async ({ where }) =>
          mocks.users.find((u) =>
            where.OR.some((c) =>
              c.username
                ? u.username === c.username
                : c.email
                  ? u.email === c.email.equals
                  : false,
            ),
          ) ?? null,
      ),
      findMany: vi.fn(async ({ where }) =>
        mocks.users.filter((u) => where.id.in.includes(u.id)),
      ),
      update: vi.fn(async ({ where, data }) =>
        Object.assign(
          mocks.users.find((u) => u.id === where.id),
          data,
        ),
      ),
      delete: vi.fn(async ({ where }) => {
        mocks.users = mocks.users.filter((u) => u.id !== where.id);
      }),
    },
  },
}));
vi.mock("@/auth", () => ({
  betterAuthServer: {
    api: {
      signUpEmail: mocks.signUpEmail,
      sendVerificationEmail: mocks.sendVerificationEmail,
      requestPasswordReset: mocks.requestPasswordReset,
    },
  },
}));
vi.mock("@/app/_lib/admin", () => ({
  requireAdmin: mocks.requireAdmin,
  recordAdminAction: mocks.recordAdminAction,
}));
vi.mock("@/app/_lib/botDeletion", () => ({ removeBot: mocks.removeBot }));
vi.mock("@/app/_lib/accountEmails", () => ({
  sendBotAlert: vi.fn(),
  sendVerificationEmail: vi.fn(async () => true),
  sendPasswordResetEmail: vi.fn(async () => true),
  sendPasswordChangedNotice: vi.fn(),
  sendTwoFactorCode: vi.fn(),
  EMAIL_CODE_MINUTES: 5,
}));
vi.mock("@/app/_lib/mailThrottle", () => ({
  clearMailThrottle: vi.fn(),
  clearResetTokens: vi.fn(),
}));

import { authMailCallback } from "@/app/_lib/authMail";
import * as accountEmails from "@/app/_lib/accountEmails";
import {
  adminCreateUser,
  adminDeleteUsers,
  adminPreviewDeleteUsers,
} from "./admin";

const PASSWORD = "a-long-enough-password";
const admin = { id: "admin-1", username: "root" };

const bot = (id, creatorId) => ({
  id,
  bitpartId: `${id}_bp`,
  botType: "tipline",
  instance: "bitpart-0:3000",
  creatorId,
});

beforeEach(() => {
  process.env.BITPART_ADMINS = "root,ops";
  mocks.users = [{ ...admin, bots: [] }];
  mocks.requireAdmin.mockResolvedValue(admin);
  mocks.removeBot.mockResolvedValue(undefined);
  mocks.signUpEmail.mockImplementation(async ({ body }) => {
    const user = {
      id: `u${mocks.users.length}`,
      username: body.username,
      email: body.email,
      emailVerified: false,
      bots: [],
      password: body.password,
    };
    mocks.users.push(user);
    return { user };
  });
  mocks.sendVerificationEmail.mockImplementation(async ({ body }) =>
    authMailCallback("verify-email")({
      user: { id: "x", email: body.email },
      token: "verify",
    }),
  );
  mocks.requestPasswordReset.mockImplementation(async ({ body }) =>
    authMailCallback("reset-password")({
      user: { id: "x", email: body.email },
      token: "reset",
    }),
  );
});

afterEach(() => {
  delete process.env.BITPART_ADMINS;
  vi.clearAllMocks();
});

const audits = () => mocks.recordAdminAction.mock.calls.map(([a]) => a);

describe("adminCreateUser", () => {
  it("creates a user with a password, through the sign-up path", async () => {
    const result = await adminCreateUser({
      username: "carol",
      email: " Carol@Mail.org ",
      passwordMode: "set",
      password: PASSWORD,
      passwordConfirm: PASSWORD,
    });

    expect(result.success).toMatch(
      /carol created; a confirmation link was sent/,
    );
    expect(mocks.signUpEmail).toHaveBeenCalledWith({
      body: {
        email: "carol@mail.org",
        password: PASSWORD,
        name: "carol",
        username: "carol",
      },
    });
    expect(accountEmails.sendVerificationEmail).toHaveBeenCalled();
    expect(accountEmails.sendPasswordResetEmail).not.toHaveBeenCalled();
    expect(audits()[0]).toMatchObject({
      action: "user.create",
      details: { passwordMode: "set", hasEmail: true, emailConfirmed: false },
    });
    expect(JSON.stringify(audits())).not.toContain(PASSWORD);
  });

  it("marks the email confirmed without sending a confirmation", async () => {
    await adminCreateUser({
      username: "carol",
      email: "carol@mail.org",
      emailConfirmed: true,
      password: PASSWORD,
      passwordConfirm: PASSWORD,
    });

    expect(mocks.users.at(-1).emailVerified).toBe(true);
    expect(accountEmails.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it("emails a reset link, with a random unusable password first", async () => {
    const result = await adminCreateUser({
      username: "dave",
      email: "dave@mail.org",
      emailConfirmed: true,
      passwordMode: "link",
    });

    expect(result.success).toMatch(/password reset link was sent/);
    expect(mocks.users.at(-1).password.length).toBeGreaterThanOrEqual(60);
    expect(mocks.requestPasswordReset).toHaveBeenCalledWith({
      body: { email: "dave@mail.org" },
    });
    expect(accountEmails.sendPasswordResetEmail).toHaveBeenCalled();
  });

  it("gives a user without an email a placeholder", async () => {
    await adminCreateUser({
      username: "erin",
      password: PASSWORD,
      passwordConfirm: PASSWORD,
    });

    expect(mocks.users.at(-1).email).toMatch(/@no-email\.invalid$/);
    expect(accountEmails.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it("allows admin usernames", async () => {
    expect(
      (
        await adminCreateUser({
          username: "ops",
          password: PASSWORD,
          passwordConfirm: PASSWORD,
        })
      ).success,
    ).toMatch(/created/);
  });

  it("refuses without a password or an email for the link", async () => {
    expect(
      (await adminCreateUser({ username: "frank", passwordMode: "link" })).error
        .general,
    ).toMatch(/Add an email address/);
    expect(
      (
        await adminCreateUser({
          username: "frank",
          password: "",
          passwordConfirm: "",
        })
      ).error.password,
    ).toBeTruthy();
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });

  it("checks the password, confirmation and duplicates", async () => {
    expect(
      (
        await adminCreateUser({
          username: "g",
          password: "short",
          passwordConfirm: "short",
        })
      ).error.password,
    ).toMatch(/at least 15/);
    expect(
      (
        await adminCreateUser({
          username: "g",
          password: PASSWORD,
          passwordConfirm: "other",
        })
      ).error.passwordConfirm,
    ).toMatch(/match/);
    expect(
      (
        await adminCreateUser({
          username: "root",
          password: PASSWORD,
          passwordConfirm: PASSWORD,
        })
      ).error.username,
    ).toMatch(/already exists/);
    expect(mocks.signUpEmail).not.toHaveBeenCalled();
  });
});

describe("adminDeleteUsers", () => {
  beforeEach(() => {
    mocks.users.push(
      { id: "u1", username: "alice", bots: [bot("b1", "u1"), bot("b2", "u1")] },
      { id: "u2", username: "bob", bots: [] },
      { id: "u3", username: "ops", bots: [] },
    );
  });

  it("previews each user's bots, and who can't be deleted", async () => {
    expect(
      (await adminPreviewDeleteUsers(["u1", "admin-1", "u3"])).users,
    ).toEqual(
      expect.arrayContaining([
        { id: "u1", username: "alice", bots: 2, refused: null },
        {
          id: "admin-1",
          username: "root",
          bots: 0,
          refused: "You can't delete yourself.",
        },
        expect.objectContaining({
          id: "u3",
          refused: expect.stringMatching(/Admins can't/),
        }),
      ]),
    );
  });

  it("deletes each bot through the bot deletion path, then the user", async () => {
    const { results } = await adminDeleteUsers(["u1", "u2"]);

    expect(mocks.removeBot.mock.calls.map(([b]) => b.id)).toEqual(["b1", "b2"]);
    expect(results).toEqual([
      { id: "u1", username: "alice", ok: true, botsDeleted: 2 },
      { id: "u2", username: "bob", ok: true, botsDeleted: 0 },
    ]);
    expect(mocks.users.map((u) => u.id)).toEqual(["admin-1", "u3"]);
    expect(audits().map((a) => [a.action, a.targetId, a.details.bots])).toEqual(
      [
        ["user.delete", "u1", 2],
        ["user.delete", "u2", 0],
      ],
    );
  });

  it("stops for a user when bitpart fails, keeping them", async () => {
    mocks.removeBot.mockRejectedValueOnce(new Error("bitpart down"));

    const { results } = await adminDeleteUsers(["u1", "u2"]);

    expect(mocks.removeBot).toHaveBeenCalledTimes(1);
    expect(results[0]).toMatchObject({
      id: "u1",
      ok: false,
      botsDeleted: 0,
      error: expect.stringMatching(/bitpart down/),
    });
    expect(results[1]).toMatchObject({ id: "u2", ok: true });
    expect(mocks.users.map((u) => u.id)).toContain("u1");
    expect(audits()[0].action).toBe("user.delete_failed");
  });

  it("refuses yourself and admins", async () => {
    const { results } = await adminDeleteUsers(["admin-1", "u3"]);

    expect(results.every((r) => !r.ok)).toBe(true);
    expect(mocks.users).toHaveLength(4);
    expect(mocks.recordAdminAction).not.toHaveBeenCalled();
  });

  it("caps a request at 100 users", async () => {
    const ids = Array.from({ length: 101 }, (_, i) => `x${i}`);

    expect((await adminDeleteUsers(ids)).error).toMatch(/at most 100/);
  });

  it("needs an admin", async () => {
    mocks.requireAdmin.mockRejectedValue(
      Object.assign(new Error("NEXT_REDIRECT"), { path: "/manage" }),
    );

    await expect(adminDeleteUsers(["u2"])).rejects.toThrow("NEXT_REDIRECT");
    await expect(adminCreateUser({ username: "x" })).rejects.toThrow(
      "NEXT_REDIRECT",
    );
    expect(mocks.users).toHaveLength(4);
  });
});
