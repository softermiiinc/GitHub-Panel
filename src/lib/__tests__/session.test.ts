import { describe, it, expect, vi, afterEach } from "vitest";

// Mock next-auth and dependencies before importing session
vi.mock("next-auth", () => ({ default: vi.fn() }));
vi.mock("next-auth/jwt", () => ({}));
vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      status: init?.status || 200,
      json: async () => body,
    }),
  },
}));
vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("@/lib/db", () => ({ prisma: {} }));
vi.mock("@/lib/roles", () => ({
  getUserRole: vi.fn(),
  meetsMinRole: (userRole: string, minRole: string) => {
    const h: Record<string, number> = { viewer: 0, admin: 1, owner: 2 };
    return (h[userRole] ?? 0) >= (h[minRole] ?? 0);
  },
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: vi.fn(() => ({ allowed: true, remaining: 59 })),
}));

import { assertMinRole, hasBillingAccess, assertBillingAccess } from "../session";

describe("assertMinRole", () => {
  it("returns null when role meets requirement", () => {
    expect(assertMinRole("owner", "owner")).toBeNull();
    expect(assertMinRole("owner", "admin")).toBeNull();
    expect(assertMinRole("admin", "admin")).toBeNull();
    expect(assertMinRole("admin", "viewer")).toBeNull();
    expect(assertMinRole("viewer", "viewer")).toBeNull();
  });

  it("returns 403 response when viewer tries admin", async () => {
    const response = assertMinRole("viewer", "admin");
    expect(response).not.toBeNull();
    expect(response!.status).toBe(403);
    const body = await response!.json();
    expect(body.error).toContain("admin");
  });

  it("returns 403 for admin trying owner", () => {
    const response = assertMinRole("admin", "owner");
    expect(response).not.toBeNull();
    expect(response!.status).toBe(403);
  });

  it("returns 403 for viewer trying owner", () => {
    const response = assertMinRole("viewer", "owner");
    expect(response).not.toBeNull();
    expect(response!.status).toBe(403);
  });
});

describe("hasBillingAccess", () => {
  const original = process.env.AUTO_ADMIN_USERS;
  afterEach(() => {
    if (original === undefined) delete process.env.AUTO_ADMIN_USERS;
    else process.env.AUTO_ADMIN_USERS = original;
  });

  it("allows GitHub org owners regardless of env list", () => {
    process.env.AUTO_ADMIN_USERS = "";
    expect(hasBillingAccess("anybody", "owner")).toBe(true);
  });

  it("allows non-owner users explicitly listed in AUTO_ADMIN_USERS", () => {
    process.env.AUTO_ADMIN_USERS = "alice,bob,Carol";
    expect(hasBillingAccess("alice", "admin")).toBe(true);
    expect(hasBillingAccess("BOB", "admin")).toBe(true); // case-insensitive
    expect(hasBillingAccess("carol", "viewer")).toBe(true);
  });

  it("denies admins not listed in AUTO_ADMIN_USERS", () => {
    process.env.AUTO_ADMIN_USERS = "alice";
    expect(hasBillingAccess("eve", "admin")).toBe(false);
  });

  it("denies viewers not listed in AUTO_ADMIN_USERS", () => {
    process.env.AUTO_ADMIN_USERS = "alice";
    expect(hasBillingAccess("eve", "viewer")).toBe(false);
  });

  it("treats empty/missing AUTO_ADMIN_USERS as deny-all (except owner)", () => {
    delete process.env.AUTO_ADMIN_USERS;
    expect(hasBillingAccess("alice", "admin")).toBe(false);
    expect(hasBillingAccess("alice", "viewer")).toBe(false);
    expect(hasBillingAccess("alice", "owner")).toBe(true);
  });

  it("trims whitespace in AUTO_ADMIN_USERS entries", () => {
    process.env.AUTO_ADMIN_USERS = " alice , bob ";
    expect(hasBillingAccess("alice", "admin")).toBe(true);
    expect(hasBillingAccess("bob", "admin")).toBe(true);
  });
});

describe("assertBillingAccess", () => {
  const original = process.env.AUTO_ADMIN_USERS;
  afterEach(() => {
    if (original === undefined) delete process.env.AUTO_ADMIN_USERS;
    else process.env.AUTO_ADMIN_USERS = original;
  });

  it("returns null for owner", () => {
    process.env.AUTO_ADMIN_USERS = "";
    expect(assertBillingAccess("anybody", "owner")).toBeNull();
  });

  it("returns null for AUTO_ADMIN_USERS member", () => {
    process.env.AUTO_ADMIN_USERS = "alice";
    expect(assertBillingAccess("alice", "admin")).toBeNull();
  });

  it("returns 403 for non-owner not in AUTO_ADMIN_USERS", async () => {
    process.env.AUTO_ADMIN_USERS = "alice";
    const response = assertBillingAccess("eve", "admin");
    expect(response).not.toBeNull();
    expect(response!.status).toBe(403);
    const body = await response!.json();
    expect(body.error).toContain("Billing");
  });
});
