import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: null,
  botCount: 0,
  botCreate: vi.fn(async ({ data }) => ({ id: "row-1", ...data })),
  sendBitpartMessage: vi.fn(),
}));

vi.mock("./getUser", () => ({ getUser: async () => mocks.user }));
vi.mock("./formatBot", () => ({ formatCsml: vi.fn(async () => "CSML") }));
vi.mock("@/app/_lib/bitpart", () => ({
  emsUrl: (path) => `http://ems/${path}`,
  sendBitpartMessage: mocks.sendBitpartMessage,
}));
vi.mock("@/lib/prisma", () => {
  const tx = {
    bot: {
      count: vi.fn(async () => mocks.botCount),
      create: mocks.botCreate,
    },
    state: {
      findUnique: vi.fn(async () => null),
      update: vi.fn(async () => ({})),
    },
  };
  return { prisma: { $transaction: vi.fn(async (fn) => fn(tx)), tx } };
});

import { prisma } from "@/lib/prisma";
import { createBot } from "./createBot";
import { botLimit } from "@/app/_lib/botLimit";
import { MAX_BOTS } from "@/app/constants";

const newBot = () =>
  createBot({ botType: "tipline", botName: "Tips" }, "bot-1", "alice", "PC");

beforeEach(() => {
  process.env.BITPART_SERVER_HOSTS = "bp:5000";
  mocks.user = { id: "user-1", username: "alice", maxBots: null };
  mocks.botCount = 0;
  mocks.sendBitpartMessage.mockImplementation(async (host, message) =>
    message.message_type === "LinkChannel"
      ? { message_type: "Response", data: { response: "sgnl://link" } }
      : {
          message_type: "Response",
          data: { response: { bot: { id: "bot-1" } } },
        },
  );
});

afterEach(() => {
  delete process.env.BITPART_SERVER_HOSTS;
  vi.clearAllMocks();
});

describe("botLimit", () => {
  it("is the user's own limit, or MAX_BOTS", () => {
    expect(botLimit({ maxBots: null })).toBe(MAX_BOTS);
    expect(botLimit({ maxBots: 10 })).toBe(10);
    expect(botLimit({ maxBots: 0 })).toBe(0);
  });
});

describe("createBot's bot limit", () => {
  it("creates bots below the default limit", async () => {
    mocks.botCount = MAX_BOTS - 1;

    expect((await newBot()).bot.creatorId).toBe("user-1");
    expect(prisma.tx.bot.count).toHaveBeenCalledWith({
      where: { creatorId: "user-1" },
    });
  });

  it("refuses at the default limit, before asking bitpart", async () => {
    mocks.botCount = MAX_BOTS;

    await expect(newBot()).rejects.toThrow(`at most ${MAX_BOTS} bots`);
    expect(mocks.sendBitpartMessage).not.toHaveBeenCalled();
    expect(mocks.botCreate).not.toHaveBeenCalled();
  });

  it("uses the user's own limit", async () => {
    mocks.user.maxBots = MAX_BOTS + 2;
    mocks.botCount = MAX_BOTS + 1;
    expect((await newBot()).bot).toBeTruthy();

    mocks.user.maxBots = 1;
    mocks.botCount = 1;
    await expect(newBot()).rejects.toThrow("at most 1 bots");
  });
});
