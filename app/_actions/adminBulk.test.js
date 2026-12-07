import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  bots: [],
  templates: [],
  grants: [],
  users: [],
  requireAdmin: vi.fn(),
  recordAdminAction: vi.fn(),
  removeBot: vi.fn(),
  resaveBot: vi.fn(),
  checkBot: vi.fn(),
  setMaintenance: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    bot: {
      findMany: vi.fn(async ({ where }) =>
        mocks.bots.filter((b) => where.id.in.includes(b.id)),
      ),
    },
    botTemplate: {
      findMany: vi.fn(async ({ where }) =>
        mocks.templates
          .filter((t) => where.id.in.includes(t.id))
          .map((t) => ({ ...t, _count: { bots: t.inUse ?? 0 } })),
      ),
      delete: vi.fn(async ({ where }) => {
        mocks.templates = mocks.templates.filter((t) => t.id !== where.id);
      }),
    },
    botTemplateGrant: {
      createMany: vi.fn(async ({ data }) => {
        for (const d of data) {
          if (
            !mocks.grants.some(
              (g) => g.userId === d.userId && g.templateId === d.templateId,
            )
          ) {
            mocks.grants.push(d);
          }
        }
      }),
    },
    user: {
      findMany: vi.fn(async ({ where }) =>
        mocks.users.filter((u) => where.id.in.includes(u.id)),
      ),
    },
  },
}));
vi.mock("@/auth", () => ({ betterAuthServer: { api: {} } }));
vi.mock("@/app/_lib/admin", () => ({
  requireAdmin: mocks.requireAdmin,
  recordAdminAction: mocks.recordAdminAction,
}));
vi.mock("@/app/_lib/botDeletion", () => ({ removeBot: mocks.removeBot }));
vi.mock("@/app/_lib/maintenance", () => ({
  setMaintenance: mocks.setMaintenance,
}));
vi.mock("@/app/_lib/resaveBot", () => ({ resaveBot: mocks.resaveBot }));
vi.mock("@/app/_lib/botAlerts", () => ({
  CHECK_BOT_SELECT: {},
  checkBot: mocks.checkBot,
  pollerSettings: () => ({ cooldownMs: 1000 }),
}));
vi.mock("@/app/_lib/accountEmails", () => ({
  sendBotAlert: vi.fn(),
  sendVerificationEmail: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  sendPasswordChangedNotice: vi.fn(),
  sendTwoFactorCode: vi.fn(),
  EMAIL_CODE_MINUTES: 5,
}));

import {
  adminCheckBots,
  adminDeleteBots,
  adminDeleteTemplates,
  adminGrantTemplates,
  adminResaveBots,
} from "./admin";

const bot = (id) => ({
  id,
  botName: `Bot ${id}`,
  bitpartId: `${id}_bp`,
  botType: "tipline",
  instance: "bitpart-0:3000",
  creatorId: "u1",
  lastLinkStatus: "linked",
  lastCheckOutcome: "ok",
  lastCheckedAt: new Date(),
  createdAt: new Date(),
  creator: { id: "u1", username: "alice" },
});

beforeEach(() => {
  mocks.bots = [bot("b1"), bot("b2"), bot("b3")];
  mocks.templates = [
    { id: "t1", name: "Clinic" },
    { id: "t2", name: "Shelter", inUse: 2 },
  ];
  mocks.grants = [{ userId: "u1", templateId: "t1" }];
  mocks.users = [{ id: "u1" }, { id: "u2" }];
  mocks.requireAdmin.mockResolvedValue({ id: "admin-1" });
  mocks.removeBot.mockResolvedValue(undefined);
  mocks.resaveBot.mockResolvedValue(undefined);
  mocks.checkBot.mockResolvedValue("linked");
});

afterEach(() => {
  vi.clearAllMocks();
});

const audits = () =>
  mocks.recordAdminAction.mock.calls.map(([a]) => [a.action, a.targetId]);

describe("bulk bot actions", () => {
  it("deletes through the bot deletion path, skipping and reporting failures", async () => {
    mocks.removeBot.mockImplementation(async (b) => {
      if (b.id === "b2") throw new Error("bitpart down");
    });

    const { results } = await adminDeleteBots(["b1", "b2", "b3", "b1"]);

    expect(mocks.removeBot.mock.calls.map(([b]) => b.id)).toEqual([
      "b1",
      "b2",
      "b3",
    ]);
    expect(results).toEqual([
      { id: "b1", botName: "Bot b1", ok: true },
      { id: "b2", botName: "Bot b2", ok: false, error: "bitpart down" },
      { id: "b3", botName: "Bot b3", ok: true },
    ]);
    expect(audits()).toEqual([
      ["bot.delete", "b1"],
      ["bot.delete", "b3"],
    ]);
  });

  it("checks with the poller's code, at most 4 at once", async () => {
    mocks.bots = Array.from({ length: 9 }, (_, i) => bot(`b${i}`));
    let running = 0;
    let most = 0;
    mocks.checkBot.mockImplementation(async () => {
      running++;
      most = Math.max(most, running);
      await new Promise((r) => setTimeout(r, 5));
      running--;
    });

    const { bots } = await adminCheckBots(mocks.bots.map((b) => b.id));

    expect(mocks.checkBot).toHaveBeenCalledTimes(9);
    expect(mocks.checkBot).toHaveBeenCalledWith(
      expect.objectContaining({ id: "b0" }),
      { cooldownMs: 1000 },
    );
    expect(most).toBeLessThanOrEqual(4);
    expect(bots).toHaveLength(9);
  });

  it("keeps checking when one check throws", async () => {
    mocks.checkBot.mockRejectedValueOnce(new Error("db"));

    const { bots } = await adminCheckBots(["b1", "b2"]);

    expect(mocks.checkBot).toHaveBeenCalledTimes(2);
    expect(bots).toHaveLength(2);
  });

  it("re-saves one at a time with per-bot results", async () => {
    let running = 0;
    mocks.resaveBot.mockImplementation(async (b) => {
      running++;
      expect(running).toBe(1);
      await new Promise((r) => setTimeout(r, 1));
      running--;
      if (b.id === "b3") throw new Error("bad csml");
    });

    const { results } = await adminResaveBots(["b1", "b2", "b3"]);

    expect(results.map((r) => [r.id, r.ok])).toEqual([
      ["b1", true],
      ["b2", true],
      ["b3", false],
    ]);
    expect(audits()).toEqual([
      ["bot.resave", "b1"],
      ["bot.resave", "b2"],
    ]);
  });

  it("caps at 100 and needs something chosen", async () => {
    expect(
      (await adminDeleteBots(Array.from({ length: 101 }, (_, i) => `x${i}`)))
        .error,
    ).toMatch(/at most 100/);
    expect((await adminResaveBots([])).error).toMatch(/Choose/);
    expect(mocks.removeBot).not.toHaveBeenCalled();
  });
});

describe("bulk template actions", () => {
  it("deletes unused templates and skips ones in use", async () => {
    const { results } = await adminDeleteTemplates(["t1", "t2"]);

    expect(results).toEqual([
      { id: "t1", name: "Clinic", ok: true },
      { id: "t2", name: "Shelter", ok: false, error: "2 bots use it" },
    ]);
    expect(mocks.templates.map((t) => t.id)).toEqual(["t2"]);
    expect(audits()).toEqual([["template.delete", "t1"]]);
  });

  it("adds grants without removing existing ones", async () => {
    const result = await adminGrantTemplates(["t1", "t2"], ["u2", "nobody"]);

    expect(result.success).toMatch(/1 users access to 2 templates/);
    expect(mocks.grants).toEqual([
      { userId: "u1", templateId: "t1" },
      { userId: "u2", templateId: "t1" },
      { userId: "u2", templateId: "t2" },
    ]);
    expect(audits()).toEqual([
      ["template.grant_users", "t1"],
      ["template.grant_users", "t2"],
    ]);
  });

  it("needs users to grant to", async () => {
    expect((await adminGrantTemplates(["t1"], [])).error).toMatch(/users/);
  });

  it("need an admin", async () => {
    mocks.requireAdmin.mockRejectedValue(
      Object.assign(new Error("NEXT_REDIRECT"), { path: "/manage" }),
    );

    await expect(adminDeleteBots(["b1"])).rejects.toThrow("NEXT_REDIRECT");
    await expect(adminDeleteTemplates(["t1"])).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.removeBot).not.toHaveBeenCalled();
    expect(mocks.templates).toHaveLength(2);
  });
});

describe("maintenance mode", () => {
  it("is set by admins and audited", async () => {
    const { adminSetMaintenance } = await import("./admin");

    expect((await adminSetMaintenance(true)).success).toMatch(
      /Maintenance mode is on/,
    );
    expect(mocks.setMaintenance).toHaveBeenCalledWith(true);
    expect(mocks.recordAdminAction.mock.calls.at(-1)[0]).toMatchObject({
      action: "maintenance.on",
      targetType: "dashboard",
    });

    mocks.requireAdmin.mockRejectedValue(
      Object.assign(new Error("NEXT_REDIRECT"), { path: "/manage" }),
    );
    await expect(adminSetMaintenance(false)).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.setMaintenance).toHaveBeenCalledTimes(1);
  });
});
