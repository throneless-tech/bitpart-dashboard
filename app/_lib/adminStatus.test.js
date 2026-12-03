import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/app/_lib/accountEmails", () => ({ sendBotAlert: vi.fn() }));

import {
  botTypeCounts,
  checkServer,
  lastPoll,
  statusBucket,
  statusCounts,
  userTotals,
} from "./adminStatus";
import { userBuckets } from "./dbGauges";

const NOW = Date.parse("2026-11-27T12:00:00Z");
const MINUTE = 60 * 1000;
const options = { now: NOW, staleMs: 15 * MINUTE };

const bot = (fields) => ({
  botType: "tipline",
  templateId: null,
  lastLinkStatus: "linked",
  lastCheckOutcome: "ok",
  lastCheckedAt: new Date(NOW - MINUTE),
  ...fields,
});

describe("bot types", () => {
  it("counts every type, with custom for templates", () => {
    expect(
      botTypeCounts([
        bot({ botType: "broadcast" }),
        bot({ botType: "esim" }),
        bot({ botType: "esim" }),
        bot({ botType: "custom" }),
        bot({ botType: "tipline", templateId: "t1" }),
      ]),
    ).toEqual({
      broadcast: 1,
      tipline: 0,
      helpdesk: 0,
      vpn: 0,
      esim: 2,
      custom: 2,
    });
  });
});

describe("bot status", () => {
  it("puts each bot in one bucket", () => {
    expect(statusBucket(bot({}), options)).toBe("linked");
    expect(statusBucket(bot({ lastLinkStatus: "unlinked" }), options)).toBe(
      "unlinked",
    );
    expect(statusBucket(bot({ lastLinkStatus: "failing" }), options)).toBe(
      "failing",
    );
    expect(statusBucket(bot({ lastCheckOutcome: "timeout" }), options)).toBe(
      "unreachable",
    );
    expect(statusBucket(bot({ lastCheckOutcome: "error" }), options)).toBe(
      "unreachable",
    );
    expect(statusBucket(bot({ lastCheckedAt: null }), options)).toBe("stale");
    expect(
      statusBucket(
        bot({ lastCheckedAt: new Date(NOW - 16 * MINUTE) }),
        options,
      ),
    ).toBe("stale");
    expect(statusBucket(bot({ lastLinkStatus: null }), options)).toBe(
      "unreachable",
    );
  });

  it("counts the buckets, with 0s", () => {
    expect(
      statusCounts(
        [
          bot({}),
          bot({ lastCheckOutcome: "unreachable" }),
          bot({ lastCheckedAt: null }),
        ],
        options,
      ),
    ).toEqual({ linked: 1, unlinked: 0, failing: 0, unreachable: 1, stale: 1 });
  });

  it("takes the newest check as the last poll", () => {
    expect(
      lastPoll([
        bot({ lastCheckedAt: new Date(NOW - 5 * MINUTE) }),
        bot({ lastCheckedAt: new Date(NOW - MINUTE) }),
        bot({ lastCheckedAt: null }),
      ]),
    ).toEqual(new Date(NOW - MINUTE));
    expect(lastPoll([])).toBeNull();
  });
});

describe("users", () => {
  it("totals the gauge buckets", () => {
    const users = [
      {
        email: "a@mail.org",
        emailVerified: true,
        twoFactor: { verified: true },
        _count: { passkeys: 1 },
      },
      { email: "b@mail.org", emailVerified: false, _count: { passkeys: 0 } },
      {
        email: "x@no-email.invalid",
        emailVerified: false,
        _count: { passkeys: 0 },
      },
      {
        email: "c@mail.org",
        emailVerified: true,
        emailOtpEnabled: true,
        _count: { passkeys: 0 },
      },
    ];

    expect(userTotals(userBuckets(users))).toEqual({
      total: 4,
      confirmedEmail: 2,
      mfa: 2,
      passkeys: 1,
    });
  });
});

describe("checkServer", () => {
  const HOST = "bitpart-1.bitpart.bitpart.svc.cluster.local:3000";

  it("sends one ListBots for one bot", async () => {
    const send = vi.fn(async () => ({ message_type: "Response" }));

    expect(await checkServer(HOST, send)).toMatchObject({
      host: HOST,
      instance: "bitpart-1",
      status: "reachable",
      latencyMs: expect.any(Number),
    });
    expect(send).toHaveBeenCalledWith(HOST, {
      message_type: "ListBots",
      data: { limit: 1, offset: 0 },
    });
  });

  it("says why a server didn't answer", async () => {
    const fail = (fields) => async () => {
      throw Object.assign(new Error("x"), fields);
    };

    expect((await checkServer(HOST, fail({ unreachable: true }))).status).toBe(
      "unreachable",
    );
    expect((await checkServer(HOST, fail({ timedOut: true }))).status).toBe(
      "timeout",
    );
    expect(
      (await checkServer(HOST, async () => ({ message_type: "Error" }))).status,
    ).toBe("error");
  });
});
