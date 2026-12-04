import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/app/_lib/accountEmails", () => ({ sendBotAlert: vi.fn() }));

import { PAGE_SIZE } from "./adminUsers";
import { templatesQuery, validateTemplate } from "./adminTemplates";
import { renderTemplate } from "./templateCsml";

beforeEach(() => {
  process.env.EMS_SERVER_HOST = "ems:3005";
});

afterEach(() => {
  delete process.env.EMS_SERVER_HOST;
});

describe("renderTemplate", () => {
  it("puts the bot's admin code in every [passcode]", () => {
    expect(renderTemplate("a [passcode] b [passcode]", "AB12")).toBe(
      "a AB12 b AB12",
    );
    expect(renderTemplate("no tags", "AB12")).toBe("no tags");
  });
});

describe("templatesQuery", () => {
  it("searches, sorts and pages", () => {
    expect(templatesQuery({})).toMatchObject({
      where: {},
      orderBy: [{ name: "asc" }],
      take: PAGE_SIZE,
    });
    expect(
      templatesQuery({ q: "clinic", sort: "bots", dir: "desc", page: "2" }),
    ).toMatchObject({
      where: {
        OR: [
          { name: { contains: "clinic", mode: "insensitive" } },
          { description: { contains: "clinic", mode: "insensitive" } },
        ],
      },
      orderBy: [{ bots: { _count: "desc" } }, { name: "asc" }],
      skip: PAGE_SIZE,
    });
  });
});

describe("validateTemplate", () => {
  const options = (send) => ({
    send,
    host: "bitpart-0:3000",
    id: "template-check-1",
  });

  it("creates a throwaway bot with the passcode filled in, then deletes it", async () => {
    const send = vi.fn(async () => ({ message_type: "Response" }));

    expect(await validateTemplate("say [passcode]", options(send))).toEqual({
      ok: true,
    });
    expect(send.mock.calls[0]).toEqual([
      "bitpart-0:3000",
      {
        message_type: "CreateBot",
        data: {
          id: "template-check-1",
          apps_endpoint: "http://ems:3005/ems",
          flows: [
            {
              id: "Default",
              name: "Default",
              content: "say 000000",
              commands: [],
            },
          ],
          default_flow: "Default",
        },
      },
    ]);
    expect(send.mock.calls[1]).toEqual([
      "bitpart-0:3000",
      { message_type: "DeleteBot", data: { id: "template-check-1" } },
    ]);
  });

  it("gives back bitpart's error, and still deletes the bot", async () => {
    const send = vi.fn(async (host, message) =>
      message.message_type === "CreateBot"
        ? {
            message_type: "Error",
            data: { response: "syntax error at line 3" },
          }
        : { message_type: "Response" },
    );

    expect(await validateTemplate("bad", options(send))).toEqual({
      ok: false,
      error: "syntax error at line 3",
    });
    expect(send).toHaveBeenCalledTimes(2);
  });

  it("still deletes the bot when bitpart can't be reached", async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce(new Error("refused"))
      .mockRejectedValueOnce(new Error("refused"));

    expect(await validateTemplate("x", options(send))).toEqual({
      ok: false,
      error: "refused",
    });
    expect(send.mock.calls[1][1].message_type).toBe("DeleteBot");
  });

  it("needs a bitpart server", async () => {
    expect(
      await validateTemplate("x", { send: vi.fn(), host: undefined }),
    ).toMatchObject({
      ok: false,
    });
  });
});
