import bcrypt from "bcryptjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const db = {
    users: [],
    accounts: [],
    passkeys: [],
    twoFactors: [],
    sessions: [],
    grants: [],
    templates: [],
  };
  const matches = (row, where = {}) =>
    Object.entries(where).every(([k, v]) => {
      if (v && typeof v === "object" && "in" in v) return v.in.includes(row[k]);
      if (v && typeof v === "object" && "notIn" in v)
        return !v.notIn.includes(row[k]);
      return row[k] === v;
    });
  const table = (rows) => ({
    findMany: vi.fn(async ({ where } = {}) =>
      rows().filter((r) => matches(r, where)),
    ),
    findFirst: vi.fn(
      async ({ where }) => rows().find((r) => matches(r, where)) ?? null,
    ),
    deleteMany: vi.fn(async ({ where }) => {
      const all = rows();
      const gone = all.filter((r) => matches(r, where));
      for (const r of gone) all.splice(all.indexOf(r), 1);
      return { count: gone.length };
    }),
    update: vi.fn(async ({ where, data }) =>
      Object.assign(
        rows().find((r) => matches(r, where)),
        data,
      ),
    ),
    create: vi.fn(async ({ data }) => (rows().push(data), data)),
    createMany: vi.fn(async ({ data }) => {
      for (const d of data)
        if (!rows().some((r) => matches(r, d))) rows().push(d);
      return { count: data.length };
    }),
  });
  return {
    db,
    admin: null,
    requireAdmin: vi.fn(),
    recordAdminAction: vi.fn(),
    sendMail: vi.fn(async () => ({})),
    sendPasswordChangedNotice: vi.fn(async () => ({})),
    api: { sendVerificationEmail: vi.fn(), requestPasswordReset: vi.fn() },
    table,
  };
});

vi.mock("@/lib/prisma", () => {
  const { db, table } = mocks;
  const user = table(() => db.users);
  user.findUnique = vi.fn(async ({ where }) => {
    const u = db.users.find((r) => r.id === where.id);
    if (!u) return null;
    const tf = db.twoFactors.find((t) => t.userId === u.id);
    return {
      ...u,
      twoFactor: tf ? { verified: tf.verified } : null,
      _count: {
        passkeys: db.passkeys.filter((p) => p.userId === u.id).length,
        bots: 0,
      },
    };
  });
  return {
    prisma: {
      user,
      account: table(() => db.accounts),
      passkey: table(() => db.passkeys),
      twoFactor: table(() => db.twoFactors),
      session: table(() => db.sessions),
      botTemplate: table(() => db.templates),
      botTemplateGrant: table(() => db.grants),
      $transaction: vi.fn(async (ops) => Promise.all(ops)),
    },
  };
});
vi.mock("@/auth", () => ({ betterAuthServer: { api: mocks.api } }));
vi.mock("@/app/_lib/admin", () => ({
  requireAdmin: mocks.requireAdmin,
  recordAdminAction: mocks.recordAdminAction,
}));
vi.mock("@/app/_lib/mail", () => ({ sendMail: mocks.sendMail }));
vi.mock("@/app/_lib/accountEmails", () => ({
  sendPasswordChangedNotice: mocks.sendPasswordChangedNotice,
  sendVerificationEmail: vi.fn(async () => true),
  sendPasswordResetEmail: vi.fn(async () => true),
}));
vi.mock("@/app/_lib/emailInUse", async (importOriginal) => ({
  ...(await importOriginal()),
  emailInUse: async (email, userId) =>
    mocks.db.users.some(
      (u) => u.id !== userId && u.email.toLowerCase() === email.toLowerCase(),
    ),
}));
vi.mock("@/app/_lib/mailThrottle", () => ({
  clearMailThrottle: vi.fn(),
  clearResetTokens: vi.fn(),
}));

import { authMailCallback } from "@/app/_lib/authMail";
import * as accountEmails from "@/app/_lib/accountEmails";
import {
  adminChangeEmail,
  adminEmailUsers,
  adminEndSessions,
  adminPreviewEmail,
  adminRemoveEmail,
  adminRemovePasskeys,
  adminResetMfa,
  adminSendResetLink,
  adminSetBotLimit,
  adminSetEmailConfirmed,
  adminSetPassword,
  adminSetTemplateGrants,
} from "./admin";

const PLACEHOLDER = "0b6e6f2e-7c4e-4a43-9d0f-2f7f3b1d9b11@no-email.invalid";
let alice;

beforeEach(() => {
  const { db } = mocks;
  for (const rows of Object.values(db)) rows.length = 0;
  alice = {
    id: "u1",
    username: "alice",
    email: "alice@mail.org",
    emailVerified: true,
    emailOtpEnabled: true,
    twoFactorEnabled: true,
    maxBots: null,
  };
  db.users.push(alice, {
    id: "u2",
    username: "bob",
    email: "bob@mail.org",
    emailVerified: false,
  });
  db.twoFactors.push({ userId: "u1", verified: false, backupCodes: "enc" });
  db.passkeys.push(
    { id: "pk1", userId: "u1", name: "Laptop" },
    { id: "pk2", userId: "u1", name: "Phone" },
    { id: "pk3", userId: "u2", name: "Bob's" },
  );
  db.accounts.push({
    id: "acc1",
    userId: "u1",
    providerId: "credential",
    password: "old",
  });
  db.sessions.push(
    { id: "s1", userId: "u1" },
    { id: "s2", userId: "u1" },
    { id: "s3", userId: "u2" },
  );
  db.templates.push({ id: "t1" }, { id: "t2" });

  mocks.admin = {
    id: "admin-1",
    username: "root",
    email: "root@mail.org",
    emailVerified: true,
  };
  mocks.requireAdmin.mockImplementation(async () => mocks.admin);
  mocks.api.sendVerificationEmail.mockImplementation(async ({ body }) =>
    authMailCallback("verify-email")({
      user: { ...alice, email: body.email },
      token: "tok",
    }),
  );
  mocks.api.requestPasswordReset.mockImplementation(async () =>
    authMailCallback("reset-password")({ user: alice, token: "reset" }),
  );
});

afterEach(() => {
  vi.clearAllMocks();
});

const audited = () => mocks.recordAdminAction.mock.calls.map(([a]) => a);

describe("every admin action", () => {
  it("checks the admin first and stops if requireAdmin redirects", async () => {
    mocks.requireAdmin.mockRejectedValue(
      Object.assign(new Error("NEXT_REDIRECT"), { path: "/manage" }),
    );

    for (const call of [
      () => adminResetMfa("u1"),
      () => adminSetPassword("u1", "a-long-enough-password"),
      () => adminEndSessions("u1"),
      () => adminEmailUsers({ userIds: ["u1"], subject: "s", body: "b" }),
    ]) {
      await expect(call()).rejects.toThrow("NEXT_REDIRECT");
    }

    expect(mocks.db.sessions).toHaveLength(3);
    expect(mocks.recordAdminAction).not.toHaveBeenCalled();
  });
});

describe("email", () => {
  it("changes it unconfirmed, sends a confirmation, and turns email codes off", async () => {
    const result = await adminChangeEmail("u1", " New@Mail.org ");

    expect(result.success).toMatch(/confirmation link/);
    expect(alice).toMatchObject({
      email: "new@mail.org",
      emailVerified: false,
      emailOtpEnabled: false,
      twoFactorEnabled: false,
    });
    expect(mocks.db.twoFactors).toHaveLength(0);
    expect(mocks.api.sendVerificationEmail).toHaveBeenCalledWith({
      body: { email: "new@mail.org" },
    });
    expect(accountEmails.sendVerificationEmail).toHaveBeenCalledWith({
      user: expect.objectContaining({ email: "new@mail.org" }),
      token: "tok",
    });
    expect(audited()[0]).toMatchObject({
      action: "user.change_email",
      targetId: "u1",
      details: { emailCodesTurnedOff: true, confirmationSent: true },
    });
  });

  it("keeps the authenticator app when turning email codes off", async () => {
    mocks.db.twoFactors[0].verified = true;

    await adminChangeEmail("u1", "new@mail.org");

    expect(alice.emailOtpEnabled).toBe(false);
    expect(alice.twoFactorEnabled).toBe(true);
    expect(mocks.db.twoFactors).toHaveLength(1);
  });

  it("follows the same rules as a user's own change", async () => {
    expect((await adminChangeEmail("u1", "BOB@mail.org")).error).toMatch(
      /in use/,
    );
    expect((await adminChangeEmail("u1", "nope")).error).toMatch(/valid/);
    expect((await adminChangeEmail("u1", PLACEHOLDER)).error).toMatch(/valid/);
    expect((await adminChangeEmail("u1", "alice@mail.org")).error).toMatch(
      /already/,
    );
    expect((await adminChangeEmail("nobody", "x@mail.org")).error).toMatch(
      /no longer exists/,
    );
    expect(alice.email).toBe("alice@mail.org");
  });

  it("removes it, leaving a placeholder", async () => {
    await adminRemoveEmail("u1");

    expect(alice.email).toMatch(/@no-email\.invalid$/);
    expect(alice.emailVerified).toBe(false);
    expect(alice.emailOtpEnabled).toBe(false);
    expect((await adminRemoveEmail("u1")).error).toMatch(/don't have/);
  });

  it("marks it confirmed or unconfirmed", async () => {
    await adminSetEmailConfirmed("u2", true);
    expect(mocks.db.users[1].emailVerified).toBe(true);

    await adminSetEmailConfirmed("u1", false);
    expect(alice.emailVerified).toBe(false);
    expect(alice.emailOtpEnabled).toBe(false);
    expect(audited().map((a) => a.action)).toEqual([
      "user.mark_email_confirmed",
      "user.mark_email_unconfirmed",
    ]);
  });
});

describe("two-step verification and passkeys", () => {
  it("resets mfa but keeps passkeys", async () => {
    await adminResetMfa("u1");

    expect(alice).toMatchObject({
      twoFactorEnabled: false,
      emailOtpEnabled: false,
    });
    expect(mocks.db.twoFactors).toHaveLength(0);
    expect(mocks.db.passkeys.filter((p) => p.userId === "u1")).toHaveLength(2);
  });

  it("removes one passkey, or all of the user's", async () => {
    await adminRemovePasskeys("u1", "pk1");
    expect(mocks.db.passkeys.map((p) => p.id)).toEqual(["pk2", "pk3"]);

    await adminRemovePasskeys("u1", "pk3");
    expect(mocks.db.passkeys.map((p) => p.id)).toEqual(["pk2", "pk3"]);

    await adminRemovePasskeys("u1");
    expect(mocks.db.passkeys.map((p) => p.id)).toEqual(["pk3"]);
    expect(audited().map((a) => a.action)).toEqual([
      "user.remove_passkey",
      "user.remove_passkey",
      "user.remove_all_passkeys",
    ]);
  });
});

describe("passwords and sessions", () => {
  it("sets a password, ends sessions and emails a notice, never auditing it", async () => {
    expect((await adminSetPassword("u1", "short")).error).toMatch(
      /at least 15/,
    );

    const result = await adminSetPassword("u1", "a-long-enough-password");

    expect(result.success).toMatch(/emailed/);
    expect(
      await bcrypt.compare(
        "a-long-enough-password",
        mocks.db.accounts[0].password,
      ),
    ).toBe(true);
    expect(mocks.db.sessions.map((s) => s.id)).toEqual(["s3"]);
    expect(mocks.sendPasswordChangedNotice).toHaveBeenCalledWith(
      expect.objectContaining({ id: "u1" }),
    );
    expect(JSON.stringify(audited())).not.toContain("a-long-enough-password");
  });

  it("doesn't email a notice to a placeholder", async () => {
    alice.email = PLACEHOLDER;

    expect(
      (await adminSetPassword("u1", "a-long-enough-password")).success,
    ).not.toMatch(/emailed/);
    expect(mocks.sendPasswordChangedNotice).not.toHaveBeenCalled();
  });

  it("sends a reset link only to a real email", async () => {
    expect((await adminSendResetLink("u1")).success).toMatch(/sent/);
    expect(mocks.api.requestPasswordReset).toHaveBeenCalledWith({
      body: { email: "alice@mail.org" },
    });

    alice.email = PLACEHOLDER;
    expect((await adminSendResetLink("u1")).error).toMatch(/don't have/);
  });

  it("ends all sessions", async () => {
    expect((await adminEndSessions("u1")).success).toMatch(/2 sessions/);
    expect(mocks.db.sessions.map((s) => s.id)).toEqual(["s3"]);
  });
});

describe("bot limit and templates", () => {
  it("sets a limit, blank for the default, never below 0", async () => {
    await adminSetBotLimit("u1", "8");
    expect(alice.maxBots).toBe(8);

    expect((await adminSetBotLimit("u1", "-1")).error).toMatch(/0 or more/);
    expect((await adminSetBotLimit("u1", "2.5")).error).toMatch(/0 or more/);
    expect(alice.maxBots).toBe(8);

    await adminSetBotLimit("u1", "");
    expect(alice.maxBots).toBeNull();
  });

  it("grants only templates that exist", async () => {
    await adminSetTemplateGrants("u1", ["t1", "nope"]);
    expect(mocks.db.grants).toEqual([{ userId: "u1", templateId: "t1" }]);

    await adminSetTemplateGrants("u1", ["t2"]);
    expect(mocks.db.grants).toEqual([{ userId: "u1", templateId: "t2" }]);
  });
});

describe("emailing users", () => {
  beforeEach(() => {
    mocks.db.users.push(
      { id: "u3", username: "carol", email: PLACEHOLDER, emailVerified: true },
      {
        id: "u4",
        username: "dave",
        email: "dave@mail.org",
        emailVerified: true,
      },
    );
  });

  it("previews how many will get it", async () => {
    expect(await adminPreviewEmail(["u1", "u2", "u3", "u4"])).toEqual({
      recipients: 2,
      skipped: 2,
    });
  });

  it("sends one email per confirmed recipient", async () => {
    const result = await adminEmailUsers({
      userIds: ["u1", "u2", "u3", "u4"],
      subject: " Hello ",
      body: "News",
    });

    expect(result).toEqual({ sent: 2, failed: 0, skipped: 2 });
    expect(mocks.sendMail.mock.calls.map(([m]) => m.to)).toEqual([
      "alice@mail.org",
      "dave@mail.org",
    ]);
    expect(mocks.sendMail.mock.calls[0][0]).toMatchObject({
      kind: "admin_message",
      subject: "Hello",
      text: "Hi alice,\n\nNews",
    });
    expect(audited()[0]).toMatchObject({
      action: "users.email",
      details: { sent: 2, skipped: 2 },
    });
  });

  it("counts failures without stopping", async () => {
    mocks.sendMail.mockRejectedValueOnce(new Error("smtp down"));

    expect(
      await adminEmailUsers({ userIds: ["u1", "u4"], subject: "s", body: "b" }),
    ).toEqual({
      sent: 1,
      failed: 1,
      skipped: 0,
    });
  });

  it("sends a test to the admin only", async () => {
    expect(
      (
        await adminEmailUsers({
          userIds: ["u1"],
          subject: "s",
          body: "b",
          test: true,
        })
      ).success,
    ).toMatch(/Test/);
    expect(mocks.sendMail).toHaveBeenCalledTimes(1);
    expect(mocks.sendMail.mock.calls[0][0]).toMatchObject({
      to: "root@mail.org",
      subject: "[Test] s",
    });
  });

  it("needs a subject and message", async () => {
    expect(
      (await adminEmailUsers({ userIds: ["u1"], subject: " ", body: "b" }))
        .error,
    ).toMatch(/subject/);
    expect(mocks.sendMail).not.toHaveBeenCalled();
  });
});
