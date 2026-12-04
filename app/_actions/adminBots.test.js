import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  bots: [],
  user: null,
  adminState: vi.fn(),
  requireAdmin: vi.fn(),
  recordAdminAction: vi.fn(),
  sendBitpartMessage: vi.fn(),
  readBotBitpart: vi.fn(),
  formatCsml: vi.fn(async () => "CSML"),
}));

vi.mock("@/lib/prisma", () => {
  const find = (where) =>
    mocks.bots.find(
      (b) =>
        b.id === where.id &&
        (!where.creatorId || b.creatorId === where.creatorId),
    ) ?? null;
  const bot = {
    findUnique: vi.fn(async ({ where }) => find(where)),
    findFirst: vi.fn(async ({ where }) => find(where)),
    update: vi.fn(async ({ where, data }) => Object.assign(find(where), data)),
  };
  return {
    prisma: {
      bot,
      botAlert: { deleteMany: vi.fn() },
      $transaction: vi.fn(async (fn) => fn({ bot })),
    },
  };
});
vi.mock("@/app/_actions/getUser", () => ({ getUser: async () => mocks.user }));
vi.mock("@/app/_lib/admin", () => ({
  adminState: mocks.adminState,
  requireAdmin: mocks.requireAdmin,
  recordAdminAction: mocks.recordAdminAction,
}));
vi.mock("@/app/_lib/bitpart", async (importOriginal) => ({
  ...(await importOriginal()),
  emsUrl: () => "http://ems/ems",
  sendBitpartMessage: mocks.sendBitpartMessage,
  readBotBitpart: mocks.readBotBitpart,
}));
vi.mock("@/app/_actions/formatBot", () => ({
  formatCsml: mocks.formatCsml,
  createPasscode: async () => "ABC123",
}));
vi.mock("@/app/_lib/accountEmails", () => ({
  sendBotAlert: vi.fn(),
  sendVerificationEmail: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  sendPasswordChangedNotice: vi.fn(),
  sendTwoFactorCode: vi.fn(),
  EMAIL_CODE_MINUTES: 5,
}));
vi.mock("@/auth", () => ({ betterAuthServer: { api: {} } }));

import { getBot } from "./getUserBots";
import { updateBot } from "./updateBot";
import {
  adminCheckBot,
  adminRelinkBot,
  adminResaveBot,
  adminSetPasscode,
  adminUnlinkBot,
} from "./admin";

let bot;
const admin = { id: "admin-1", username: "root" };

beforeEach(() => {
  bot = {
    id: "b1",
    bitpartId: "Tips_alice",
    botName: "Tips",
    name: "Tips",
    botType: "tipline",
    instance: "bitpart-0.bitpart:3000",
    passcode: "OLD1",
    creatorId: "u1",
    creator: { username: "alice" },
    lastLinkStatus: "linked",
    lastCheckOutcome: null,
    lastCheckedAt: null,
    qrLink: "",
  };
  mocks.bots = [bot];
  mocks.user = admin;
  mocks.adminState.mockResolvedValue({ status: "admin", user: admin });
  mocks.requireAdmin.mockResolvedValue(admin);
  mocks.sendBitpartMessage.mockResolvedValue({
    message_type: "Response",
    data: { response: "ok" },
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

const actions = () => mocks.recordAdminAction.mock.calls.map(([a]) => a.action);

describe("admin access to other people's bots", () => {
  it("lets an admin with mfa open any bot, marked as such", async () => {
    expect(await getBot("b1", "root")).toMatchObject({
      id: "b1",
      editingAsAdmin: true,
      ownerUsername: "alice",
    });
  });

  it("doesn't let other users, or admins without mfa, see it", async () => {
    mocks.user = { id: "u2", username: "bob" };
    mocks.adminState.mockResolvedValue({ status: "not_admin" });
    expect(await getBot("b1", "bob")).toBeNull();

    mocks.user = admin;
    mocks.adminState.mockResolvedValue({ status: "no_mfa", user: admin });
    expect(await getBot("b1", "root")).toBeNull();
  });

  it("edits as the owner's bot, using the stored bitpart id, and audits it", async () => {
    await updateBot(
      {
        botType: "tipline",
        name: "New name",
        editingAsAdmin: true,
        ownerUsername: "alice",
      },
      "b1",
      "spoofed",
      "root",
      "spoofed",
      "evil:1",
    );

    expect(mocks.sendBitpartMessage).toHaveBeenCalledWith(
      "bitpart-0.bitpart:3000",
      expect.objectContaining({
        message_type: "CreateBot",
        data: expect.objectContaining({ id: "Tips_alice" }),
      }),
    );
    expect(mocks.formatCsml).toHaveBeenCalledWith(
      expect.anything(),
      "OLD1",
      "en",
    );
    expect(bot.name).toBe("New name");
    expect(bot).not.toHaveProperty("editingAsAdmin");
    expect(actions()).toEqual(["bot.edit"]);
  });

  it("refuses an edit by someone who isn't the owner or an admin", async () => {
    mocks.user = { id: "u2", username: "bob" };
    mocks.adminState.mockResolvedValue({ status: "not_admin" });

    await expect(updateBot({ name: "x" }, "b1", "", "bob")).rejects.toThrow(
      /Not authorized/,
    );
    expect(mocks.sendBitpartMessage).not.toHaveBeenCalled();
  });
});

describe("check now", () => {
  it("stores the result the same way as the poller", async () => {
    mocks.readBotBitpart.mockResolvedValue({
      message_type: "Response",
      data: {
        response: {
          channels: [
            { channel_id: "signal", status: "unlinked", send_status: "ok" },
          ],
        },
      },
    });

    const { bot: row } = await adminCheckBot("b1");

    expect(mocks.readBotBitpart).toHaveBeenCalledTimes(1);
    expect(bot).toMatchObject({
      lastLinkStatus: "unlinked",
      lastSendStatus: "ok",
      lastCheckOutcome: "ok",
    });
    expect(bot.lastCheckedAt).toBeInstanceOf(Date);
    expect(row.status).toBe("unlinked");
  });

  it("records an unreachable bitpart", async () => {
    mocks.readBotBitpart.mockRejectedValue(
      Object.assign(new Error("refused"), { unreachable: true }),
    );

    await adminCheckBot("b1");

    expect(bot.lastCheckOutcome).toBe("unreachable");
    expect(bot.lastLinkStatus).toBe("linked");
  });
});

describe("re-save and admin code", () => {
  it("re-saves through the shared helper and audits it", async () => {
    expect((await adminResaveBot("b1")).success).toMatch(/re-saved/);
    expect(mocks.sendBitpartMessage.mock.calls[0][1]).toMatchObject({
      message_type: "CreateBot",
      data: { id: "Tips_alice" },
    });
    expect(actions()).toEqual(["bot.resave"]);
  });

  it("reports a bitpart error without auditing", async () => {
    mocks.sendBitpartMessage.mockResolvedValue({
      message_type: "Error",
      data: { response: "bad csml" },
    });

    expect((await adminResaveBot("b1")).error).toMatch(/bad csml/);
    expect(actions()).toEqual([]);
  });

  it("sets a new admin code, re-saving with it, never auditing the code", async () => {
    expect((await adminSetPasscode("b1", "x")).error).toMatch(/4 to 32/);

    expect((await adminSetPasscode("b1", " new99 ")).success).toMatch(
      /changed/,
    );
    expect(mocks.formatCsml).toHaveBeenCalledWith(
      expect.anything(),
      "NEW99",
      "en",
    );
    expect(bot.passcode).toBe("NEW99");
    expect(JSON.stringify(mocks.recordAdminAction.mock.calls)).not.toContain(
      "NEW99",
    );
  });

  it("keeps the old code if bitpart refuses the new one", async () => {
    mocks.sendBitpartMessage.mockResolvedValue({
      message_type: "Error",
      data: { response: "nope" },
    });

    await adminSetPasscode("b1", "NEW99");
    expect(bot.passcode).toBe("OLD1");
  });
});

describe("unlink and relink", () => {
  it("unlinks the signal channel", async () => {
    expect((await adminUnlinkBot("b1")).success).toMatch(/linked device/);
    expect(mocks.sendBitpartMessage).toHaveBeenCalledWith(
      "bitpart-0.bitpart:3000",
      {
        message_type: "DeleteChannel",
        data: { id: "signal", bot_id: "Tips_alice" },
      },
    );
    expect(bot.lastLinkStatus).toBe("unlinked");
    expect(actions()).toEqual(["bot.unlink"]);
  });

  it("relinks and gives back the qr link", async () => {
    mocks.sendBitpartMessage.mockResolvedValue({
      message_type: "Response",
      data: { response: "sgnl://linkdevice?x" },
    });

    expect(await adminRelinkBot("b1")).toEqual({ qr: "sgnl://linkdevice?x" });
    expect(mocks.sendBitpartMessage.mock.calls[0][1]).toMatchObject({
      message_type: "LinkChannel",
      data: { id: "signal", bot_id: "Tips_alice", device_name: "bitpart" },
    });
    expect(bot.qrLink).toBe("sgnl://linkdevice?x");
    expect(JSON.stringify(mocks.recordAdminAction.mock.calls)).not.toContain(
      "sgnl://",
    );
  });

  it("needs an admin", async () => {
    mocks.requireAdmin.mockRejectedValue(
      Object.assign(new Error("NEXT_REDIRECT"), { path: "/manage" }),
    );

    await expect(adminUnlinkBot("b1")).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.sendBitpartMessage).not.toHaveBeenCalled();
  });
});
