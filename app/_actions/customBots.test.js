import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: null,
  bots: [],
  templates: [],
  grants: [],
  requireAdmin: vi.fn(),
  recordAdminAction: vi.fn(),
  adminState: vi.fn(async () => ({ status: "not_admin" })),
  sendBitpartMessage: vi.fn(),
}));

vi.mock("@/lib/prisma", () => {
  const grantFind = async ({ where }) =>
    mocks.grants.find(
      (g) =>
        g.userId === where.userId_templateId.userId &&
        g.templateId === where.userId_templateId.templateId,
    ) ?? null;
  const findBot = (where) =>
    mocks.bots.find(
      (b) =>
        b.id === where.id &&
        (!where.creatorId || b.creatorId === where.creatorId),
    ) ?? null;
  const tx = {
    bot: {
      count: vi.fn(async () => 0),
      create: vi.fn(async ({ data }) => {
        const bot = { id: `b${mocks.bots.length + 1}`, ...data };
        mocks.bots.push(bot);
        return bot;
      }),
      update: vi.fn(async ({ where, data }) =>
        Object.assign(findBot(where), data),
      ),
    },
    botTemplateGrant: { findUnique: vi.fn(grantFind) },
    state: { findUnique: vi.fn(async () => null), update: vi.fn() },
  };
  return {
    prisma: {
      bot: {
        findFirst: vi.fn(async ({ where }) => findBot(where)),
        findUnique: vi.fn(async ({ where }) => findBot(where)),
      },
      botTemplate: {
        findUnique: vi.fn(async ({ where }) => {
          const t = mocks.templates.find((x) => x.id === where.id);
          return t
            ? {
                ...t,
                _count: {
                  bots: mocks.bots.filter((b) => b.templateId === t.id).length,
                },
                grants: [],
              }
            : null;
        }),
        findFirst: vi.fn(
          async ({ where }) =>
            mocks.templates.find(
              (t) =>
                t.name.toLowerCase() === where.name.equals.toLowerCase() &&
                (!where.id || t.id !== where.id.not),
            ) ?? null,
        ),
        create: vi.fn(async ({ data }) => {
          const t = { id: `t${mocks.templates.length + 1}`, ...data };
          mocks.templates.push(t);
          return t;
        }),
        update: vi.fn(async ({ where, data }) =>
          Object.assign(
            mocks.templates.find((t) => t.id === where.id),
            data,
          ),
        ),
        delete: vi.fn(async ({ where }) => {
          mocks.templates = mocks.templates.filter((t) => t.id !== where.id);
        }),
      },
      botTemplateGrant: {
        deleteMany: vi.fn(async ({ where }) => {
          mocks.grants = mocks.grants.filter(
            (g) =>
              g.templateId !== where.templateId ||
              where.userId.notIn.includes(g.userId),
          );
        }),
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
          where.id.in.filter((id) => id.startsWith("u")).map((id) => ({ id })),
        ),
      },
      $transaction: vi.fn(async (arg) =>
        typeof arg === "function" ? arg(tx) : Promise.all(arg),
      ),
      tx,
    },
  };
});
vi.mock("@/app/_actions/getUser", () => ({ getUser: async () => mocks.user }));
vi.mock("./getUser", () => ({ getUser: async () => mocks.user }));
vi.mock("@/app/_lib/admin", () => ({
  adminState: mocks.adminState,
  requireAdmin: mocks.requireAdmin,
  recordAdminAction: mocks.recordAdminAction,
}));
vi.mock("@/app/_lib/bitpart", async (importOriginal) => ({
  ...(await importOriginal()),
  emsUrl: () => "http://ems/ems",
  sendBitpartMessage: mocks.sendBitpartMessage,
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

import { createBot } from "./createBot";
import { updateBot } from "./updateBot";
import {
  adminDeleteTemplate,
  adminSaveTemplate,
  adminSetTemplateUsers,
} from "./admin";
import { resaveBot } from "@/app/_lib/resaveBot";

const CSML = 'start:\n  say "code is [passcode]"\n  goto end';

const contentOf = (call) => call[1].data.flows[0].content;
const createBotCalls = () =>
  mocks.sendBitpartMessage.mock.calls.filter(
    ([, m]) => m.message_type === "CreateBot",
  );

beforeEach(() => {
  process.env.BITPART_SERVER_HOSTS = "bitpart-0:3000";
  mocks.user = { id: "u1", username: "alice", maxBots: null };
  mocks.bots = [];
  mocks.templates = [
    { id: "t1", name: "Clinic", description: "For clinics", csml: CSML },
  ];
  mocks.grants = [{ userId: "u1", templateId: "t1" }];
  mocks.requireAdmin.mockResolvedValue({ id: "admin-1" });
  mocks.sendBitpartMessage.mockImplementation(async (host, message) => {
    if (message.message_type === "LinkChannel") {
      return {
        message_type: "Response",
        data: { response: "sgnl://linkdevice?x" },
      };
    }
    if (message.message_type === "CreateBot") {
      return {
        message_type: "Response",
        data: { response: { bot: { id: message.data.id } } },
      };
    }
    return { message_type: "Response", data: { response: "ok" } };
  });
});

afterEach(() => {
  delete process.env.BITPART_SERVER_HOSTS;
  vi.clearAllMocks();
});

const newCustomBot = (fields = {}) =>
  createBot(
    {
      botType: "custom",
      templateId: "t1",
      botName: "Clinic bot",
      name: "Our clinic",
      expireTimer: "0",
      about: "sneaked in",
      ...fields,
    },
    "Clinic_bot_alice",
    "alice",
    "AB12CD",
  );

describe("creating a custom bot", () => {
  it("builds the flow from the template with the bot's admin code", async () => {
    const { bot } = await newCustomBot();

    expect(contentOf(createBotCalls()[0])).toBe(
      'start:\n  say "code is AB12CD"\n  goto end',
    );
    expect(bot).toMatchObject({
      botType: "custom",
      templateId: "t1",
      botName: "Clinic bot",
      name: "Our clinic",
      passcode: "AB12CD",
      creatorId: "u1",
    });
    expect(bot).not.toHaveProperty("about");
  });

  it("needs a grant for the template", async () => {
    mocks.grants = [];

    await expect(newCustomBot()).rejects.toThrow(
      /can't create a bot from this template/,
    );
    expect(mocks.sendBitpartMessage).not.toHaveBeenCalled();
  });

  it("can't be done by naming a type, without a template", async () => {
    await expect(newCustomBot({ templateId: undefined })).rejects.toThrow(
      /template/,
    );
  });

  it("treats any templateId as a custom bot that needs the grant", async () => {
    mocks.grants = [];

    await expect(
      createBot(
        {
          botType: "tipline",
          templateId: "t1",
          botName: "Tips",
          name: "Tips",
          expireTimer: "0",
        },
        "Tips_alice",
        "alice",
        "AB12CD",
      ),
    ).rejects.toThrow(/template/);
    expect(mocks.bots).toHaveLength(0);
  });

  it("keeps built-in bots without a template", async () => {
    await createBot(
      { botType: "tipline", botName: "Tips", name: "Tips", expireTimer: "0" },
      "Tips_alice",
      "alice",
      "AB12CD",
    );

    expect(mocks.bots[0].botType).toBe("tipline");
    expect(mocks.bots[0]).not.toHaveProperty("templateId");
  });
});

describe("editing and re-saving a custom bot", () => {
  beforeEach(async () => {
    await newCustomBot();
    mocks.sendBitpartMessage.mockClear();
  });

  it("only changes the public name, and sends the template's current flow", async () => {
    mocks.templates[0].csml = 'start:\n  say "new [passcode]"';

    await updateBot(
      { name: "New public name", botName: "renamed", about: "x" },
      "b1",
      "",
      "alice",
    );

    expect(mocks.bots[0]).toMatchObject({
      name: "New public name",
      botName: "Clinic bot",
    });
    expect(mocks.bots[0]).not.toHaveProperty("about");
    expect(contentOf(createBotCalls()[0])).toBe('start:\n  say "new AB12CD"');
  });

  it("re-saves through the shared helper with the template", async () => {
    mocks.templates[0].csml = "v2 [passcode]";

    await resaveBot(mocks.bots[0]);

    expect(contentOf(createBotCalls()[0])).toBe("v2 AB12CD");
  });

  it("refuses when the template is gone", async () => {
    mocks.templates = [];

    await expect(resaveBot(mocks.bots[0])).rejects.toThrow(
      /template no longer exists/,
    );
  });
});

describe("templates", () => {
  const validCsml = 'start:\n  say "[passcode]"';

  it("are checked with bitpart before they're saved", async () => {
    const result = await adminSaveTemplate(null, {
      name: " Shelter ",
      description: "",
      csml: validCsml,
    });

    expect(result.success).toMatch(/created/);
    expect(mocks.templates[1]).toMatchObject({
      name: "Shelter",
      description: null,
      createdById: "admin-1",
    });
    const [create, remove] = mocks.sendBitpartMessage.mock.calls;
    expect(create[1].message_type).toBe("CreateBot");
    expect(contentOf(create)).not.toContain("[passcode]");
    expect(remove[1]).toEqual({
      message_type: "DeleteBot",
      data: { id: create[1].data.id },
    });
    expect(mocks.recordAdminAction.mock.calls[0][0]).toMatchObject({
      action: "template.create",
      details: { name: "Shelter", csmlChanged: true },
    });
    expect(JSON.stringify(mocks.recordAdminAction.mock.calls)).not.toContain(
      "say",
    );
  });

  it("show bitpart's error and aren't saved", async () => {
    mocks.sendBitpartMessage.mockImplementation(async (host, message) =>
      message.message_type === "CreateBot"
        ? { message_type: "Error", data: { response: "unexpected token" } }
        : { message_type: "Response" },
    );

    expect(
      (await adminSaveTemplate(null, { name: "Bad", csml: "nope" })).error,
    ).toMatch(/unexpected token/);
    expect(mocks.templates).toHaveLength(1);
    expect(mocks.sendBitpartMessage).toHaveBeenCalledTimes(2);
  });

  it("need a unique name and some csml", async () => {
    expect(
      (await adminSaveTemplate(null, { name: "clinic", csml: validCsml }))
        .error,
    ).toMatch(/already exists/);
    expect(
      (await adminSaveTemplate(null, { name: "X", csml: "  " })).error,
    ).toMatch(/CSML/);
    expect(
      (await adminSaveTemplate(null, { name: "", csml: validCsml })).error,
    ).toMatch(/name/);
    expect(mocks.sendBitpartMessage).not.toHaveBeenCalled();
  });

  it("can be edited, keeping the name if unchanged", async () => {
    const result = await adminSaveTemplate("t1", {
      name: "Clinic",
      description: "Updated",
      csml: validCsml,
    });

    expect(result.success).toMatch(/re-saved/);
    expect(mocks.templates[0]).toMatchObject({
      description: "Updated",
      csml: validCsml,
    });
  });

  it("can't be deleted while bots use them", async () => {
    await newCustomBot();

    expect((await adminDeleteTemplate("t1")).error).toMatch(
      /1 bots use this template/,
    );
    expect(mocks.templates).toHaveLength(1);

    mocks.bots = [];
    expect((await adminDeleteTemplate("t1")).success).toMatch(/deleted/);
    expect(mocks.templates).toHaveLength(0);
  });

  it("are given to users that exist", async () => {
    await adminSetTemplateUsers("t1", ["u2", "u3", "nobody"]);

    expect(mocks.grants).toEqual([
      { userId: "u2", templateId: "t1" },
      { userId: "u3", templateId: "t1" },
    ]);
  });

  it("need an admin", async () => {
    mocks.requireAdmin.mockRejectedValue(
      Object.assign(new Error("NEXT_REDIRECT"), { path: "/manage" }),
    );

    await expect(
      adminSaveTemplate(null, { name: "X", csml: validCsml }),
    ).rejects.toThrow("NEXT_REDIRECT");
    await expect(adminDeleteTemplate("t1")).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.templates).toHaveLength(1);
  });
});
