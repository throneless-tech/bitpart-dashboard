import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  state: null,
  findUnique: vi.fn(),
  upsert: vi.fn(),
  deleteSession: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    state: { findUnique: mocks.findUnique, upsert: mocks.upsert },
  },
}));

import {
  isMaintenanceOn,
  maintenanceAllowsPath,
  maintenanceBlocks,
  maintenanceGuard,
  resetMaintenanceCache,
  setMaintenance,
} from "./maintenance";

beforeEach(() => {
  process.env.BITPART_ADMINS = "root";
  resetMaintenanceCache();
  mocks.state = { maintenance: false };
  mocks.findUnique.mockImplementation(async () => mocks.state);
  mocks.upsert.mockImplementation(async ({ update }) => {
    mocks.state = { ...mocks.state, ...update };
  });
});

afterEach(() => {
  delete process.env.BITPART_ADMINS;
  vi.clearAllMocks();
});

describe("maintenance mode", () => {
  it("is off by default and when no state row exists", async () => {
    mocks.state = null;
    expect(await isMaintenanceOn()).toBe(false);
  });

  it("is cached briefly, but setting it takes effect straight away", async () => {
    expect(await isMaintenanceOn()).toBe(false);
    mocks.state = { maintenance: true };
    expect(await isMaintenanceOn()).toBe(false);
    expect(await isMaintenanceOn({ fresh: true })).toBe(true);

    await setMaintenance(false);
    expect(mocks.upsert).toHaveBeenCalledWith({
      where: { name: "default" },
      update: { maintenance: false },
      create: { name: "default", maintenance: false },
    });
    expect(await isMaintenanceOn()).toBe(false);
  });

  it("keeps the last value when the database can't be read", async () => {
    await setMaintenance(true);
    mocks.findUnique.mockRejectedValue(new Error("db down"));
    expect(await isMaintenanceOn({ fresh: true })).toBe(true);
  });
});

describe("which pages are blocked", () => {
  it("leaves only the direct login page open", () => {
    expect(maintenanceAllowsPath("/login")).toBe(true);
    expect(maintenanceAllowsPath("/login?message=SignUpSuccess")).toBe(true);
    expect(maintenanceAllowsPath("/login?next=/my-bots")).toBe(false);
    expect(maintenanceAllowsPath("/")).toBe(false);
    expect(maintenanceAllowsPath("/signup")).toBe(false);
    expect(maintenanceAllowsPath(null)).toBe(false);
  });

  it("blocks everyone but admins while it's on", () => {
    const admin = { user: { isAdmin: true } };
    const user = { user: { isAdmin: false } };

    expect(
      maintenanceBlocks({ maintenance: false, session: null, url: "/" }),
    ).toBe(false);
    expect(
      maintenanceBlocks({ maintenance: true, session: null, url: "/my-bots" }),
    ).toBe(true);
    expect(
      maintenanceBlocks({ maintenance: true, session: user, url: "/settings" }),
    ).toBe(true);
    expect(
      maintenanceBlocks({ maintenance: true, session: null, url: "/login" }),
    ).toBe(false);
    expect(
      maintenanceBlocks({ maintenance: true, session: admin, url: "/manage" }),
    ).toBe(false);
  });
});

describe("maintenanceGuard", () => {
  const [hook] = maintenanceGuard().hooks.after;
  const run = (returned, path = "/sign-in/username") =>
    hook.handler({
      path,
      body: {},
      context: {
        returned,
        internalAdapter: { deleteSession: mocks.deleteSession },
      },
    });

  it("only watches the login steps", () => {
    expect(hook.matcher({ path: "/sign-in/email" })).toBe(true);
    expect(hook.matcher({ path: "/passkey/verify-authentication" })).toBe(true);
    expect(hook.matcher({ path: "/get-session" })).toBe(false);
  });

  it("refuses non-admin logins while it's on, ending the new session", async () => {
    await setMaintenance(true);

    await expect(
      run({ token: "tok", user: { id: "u1", username: "alice" } }),
    ).rejects.toMatchObject({ body: { code: "MAINTENANCE" } });
    expect(mocks.deleteSession).toHaveBeenCalledWith("tok");

    await expect(
      run(
        { session: { token: "pk" }, user: { id: "u1", username: "alice" } },
        "/passkey/verify-authentication",
      ),
    ).rejects.toMatchObject({ body: { code: "MAINTENANCE" } });
    expect(mocks.deleteSession).toHaveBeenCalledWith("pk");
  });

  it("lets admins in, and everyone when it's off", async () => {
    await setMaintenance(true);
    await expect(
      run({ token: "tok", user: { id: "a1", username: "root" } }),
    ).resolves.toBeUndefined();

    await setMaintenance(false);
    await expect(
      run({ token: "tok", user: { id: "u1", username: "alice" } }),
    ).resolves.toBeUndefined();
    expect(mocks.deleteSession).not.toHaveBeenCalled();
  });

  it("leaves the password step of a two-factor login alone", async () => {
    await setMaintenance(true);
    await expect(run({ twoFactorRedirect: true })).resolves.toBeUndefined();
  });
});
