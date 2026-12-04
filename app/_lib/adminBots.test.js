import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/app/_lib/accountEmails", () => ({ sendBotAlert: vi.fn() }));

import { PAGE_SIZE } from "./adminUsers";
import { botRow, botsQuery } from "./adminBots";

const NOW = Date.parse("2026-12-01T12:00:00Z");
const STALE = 15 * 60 * 1000;
const options = { now: NOW, staleMs: STALE };
const since = new Date(NOW - STALE);

describe("botsQuery", () => {
  it("defaults to newest first", () => {
    expect(botsQuery({}, options)).toMatchObject({
      where: {},
      orderBy: [{ createdAt: "desc" }],
      skip: 0,
      take: PAGE_SIZE,
      owners: [],
    });
  });

  it("searches bot name, public name, bitpart id and owner", () => {
    const contains = { contains: "acme", mode: "insensitive" };

    expect(botsQuery({ q: "acme" }, options).where.AND[0]).toEqual({
      OR: [
        { botName: contains },
        { name: contains },
        { bitpartId: contains },
        { creator: { username: contains } },
      ],
    });
  });

  it("filters by type, with custom covering templates", () => {
    expect(botsQuery({ type: "esim" }, options).where.AND).toEqual([
      { botType: "esim", templateId: null },
    ]);
    expect(botsQuery({ type: "custom" }, options).where.AND).toEqual([
      { OR: [{ templateId: { not: null } }, { botType: "custom" }] },
    ]);
    expect(botsQuery({ type: "nope" }, options).where).toEqual({});
  });

  it("filters by server, owners and status bucket", () => {
    const { where, owners } = botsQuery(
      {
        instance: "bitpart-0.bitpart:3000",
        owners: "u1, u2,",
        status: "linked",
      },
      options,
    );

    expect(owners).toEqual(["u1", "u2"]);
    expect(where.AND).toEqual([
      { instance: "bitpart-0.bitpart:3000" },
      {
        AND: [
          { lastCheckedAt: { gte: since } },
          { lastCheckOutcome: "ok", lastLinkStatus: "linked" },
        ],
      },
      { creatorId: { in: ["u1", "u2"] } },
    ]);
  });

  it("matches the status page's stale and unreachable buckets", () => {
    expect(botsQuery({ status: "stale" }, options).where.AND[0]).toEqual({
      OR: [{ lastCheckedAt: null }, { lastCheckedAt: { lt: since } }],
    });
    expect(
      botsQuery({ status: "unreachable" }, options).where.AND[0].AND[1].OR,
    ).toContainEqual({ lastCheckOutcome: { not: "ok" } });
  });

  it("sorts", () => {
    expect(
      botsQuery({ sort: "owner", dir: "asc" }, options).orderBy[0],
    ).toEqual({
      creator: { username: "asc" },
    });
    expect(botsQuery({ sort: "name", page: "2" }, options)).toMatchObject({
      orderBy: [{ botName: "desc" }],
      skip: PAGE_SIZE,
    });
  });
});

describe("botRow", () => {
  it("shows the template name for custom bots and the pod name", () => {
    const row = botRow(
      {
        id: "b1",
        botName: "Tips",
        name: "Tips",
        botType: "tipline",
        templateId: "t1",
        template: { name: "Clinic" },
        instance: "bitpart-1.bitpart.bitpart.svc.cluster.local:3000",
        lastLinkStatus: "linked",
        lastCheckOutcome: "ok",
        lastCheckedAt: new Date(NOW - 60_000),
        creator: { id: "u1", username: "alice" },
      },
      options,
    );

    expect(row).toMatchObject({
      type: "Clinic",
      custom: true,
      owner: "alice",
      ownerId: "u1",
      instance: "bitpart-1",
      status: "linked",
    });
  });
});
