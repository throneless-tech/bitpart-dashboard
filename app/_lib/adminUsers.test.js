import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));
vi.mock("@/app/_lib/accountEmails", () => ({ sendBotAlert: vi.fn() }));

import {
  PAGE_SIZE,
  auditQuery,
  splitRecipients,
  userRow,
  usersQuery,
} from "./adminUsers";

const PLACEHOLDER = "0b6e6f2e-7c4e-4a43-9d0f-2f7f3b1d9b11@no-email.invalid";

beforeEach(() => {
  process.env.BITPART_ADMINS = "root,ops";
});

afterEach(() => {
  delete process.env.BITPART_ADMINS;
});

describe("usersQuery", () => {
  it("defaults to newest first, page 1", () => {
    expect(usersQuery({})).toMatchObject({
      where: {},
      orderBy: [{ createdAt: "desc" }],
      skip: 0,
      take: PAGE_SIZE,
      page: 1,
      sort: "created",
      dir: "desc",
    });
  });

  it("searches usernames and real emails, case-insensitively", () => {
    const { where } = usersQuery({ q: " Ali " });

    expect(where.AND[0].OR[0]).toEqual({
      username: { contains: "Ali", mode: "insensitive" },
    });
    expect(where.AND[0].OR[1].AND[0]).toEqual({
      email: { contains: "Ali", mode: "insensitive" },
    });
    expect(where.AND[0].OR[1].AND[1]).toEqual({
      NOT: { email: { endsWith: "@no-email.invalid" } },
    });
  });

  it("sorts and pages", () => {
    expect(
      usersQuery({ sort: "username", dir: "asc", page: "3" }),
    ).toMatchObject({
      orderBy: [{ username: "asc" }],
      skip: 2 * PAGE_SIZE,
      page: 3,
    });
    expect(usersQuery({ sort: "lastLogin" }).orderBy).toEqual([
      { lastLoginAt: { sort: "desc", nulls: "last" } },
    ]);
    expect(usersQuery({ sort: "bots", dir: "asc" }).orderBy[0]).toEqual({
      bots: { _count: "asc" },
    });
    expect(usersQuery({ sort: "evil", page: "-4" })).toMatchObject({
      sort: "created",
      page: 1,
    });
  });

  it("filters by email, mfa, passkeys, bots and admin", () => {
    const { where } = usersQuery({
      email: "confirmed",
      mfa: "totp",
      passkey: "yes",
      bots: "no",
      admin: "yes",
    });

    expect(where.AND).toEqual([
      {
        emailVerified: true,
        NOT: { email: { endsWith: "@no-email.invalid" } },
      },
      {
        AND: [
          { twoFactor: { is: { verified: true } } },
          {
            NOT: {
              emailOtpEnabled: true,
              emailVerified: true,
              NOT: { email: { endsWith: "@no-email.invalid" } },
            },
          },
        ],
      },
      { passkeys: { some: {} } },
      { bots: { none: {} } },
      { username: { in: ["root", "ops"] } },
    ]);
  });

  it("ignores unknown filter values", () => {
    expect(usersQuery({ email: "x", mfa: "y", admin: "maybe" }).where).toEqual(
      {},
    );
  });
});

describe("userRow", () => {
  it("never shows a placeholder email, and says who is an admin", () => {
    const row = userRow({
      id: "u1",
      username: "root",
      email: PLACEHOLDER,
      emailVerified: false,
      emailOtpEnabled: false,
      maxBots: null,
      twoFactor: { verified: true },
      _count: { passkeys: 2, bots: 1 },
    });

    expect(row).toMatchObject({
      email: null,
      emailState: "none",
      mfa: "totp",
      passkeys: 2,
      bots: 1,
      botLimit: 4,
      customLimit: false,
      isAdmin: true,
    });
  });
});

describe("splitRecipients", () => {
  it("keeps only real, confirmed addresses", () => {
    const users = [
      { id: "a", email: "a@mail.org", emailVerified: true },
      { id: "b", email: "b@mail.org", emailVerified: false },
      { id: "c", email: PLACEHOLDER, emailVerified: true },
    ];

    const { recipients, skipped } = splitRecipients(users);
    expect(recipients.map((u) => u.id)).toEqual(["a"]);
    expect(skipped).toBe(2);
  });
});

describe("auditQuery", () => {
  it("filters and pages newest first", () => {
    expect(
      auditQuery({
        adminId: "admin-1",
        action: "user.reset_mfa",
        targetType: "user",
        q: "u1",
        page: "2",
      }),
    ).toEqual({
      where: {
        adminId: "admin-1",
        action: "user.reset_mfa",
        targetType: "user",
        targetId: { contains: "u1", mode: "insensitive" },
      },
      orderBy: [{ createdAt: "desc" }],
      skip: PAGE_SIZE,
      take: PAGE_SIZE,
      page: 2,
      size: PAGE_SIZE,
    });
  });
});

describe("page size", () => {
  it("accepts 10, 25, 50 or 100, else 25", () => {
    expect(usersQuery({ size: "50", page: "3" })).toMatchObject({
      take: 50,
      skip: 100,
      size: 50,
    });
    expect(usersQuery({ size: "100" }).take).toBe(100);
    expect(usersQuery({ size: "7" }).take).toBe(PAGE_SIZE);
    expect(auditQuery({ size: "10" }).take).toBe(10);
  });
});
