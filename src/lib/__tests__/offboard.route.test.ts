import { describe, it, expect, vi, beforeEach } from "vitest";

// Minimal NextResponse stub (matches the project's other route tests)
vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => body,
    }),
  },
}));

// Spies created before the vi.mock factories run.
const m = vi.hoisted(() => ({
  getAuthenticatedSession: vi.fn(),
  assertMinRole: vi.fn(),
  listTeamsForUser: vi.fn(),
  removeTeamMember: vi.fn(),
  removeMember: vi.fn(),
  logAction: vi.fn(),
  notifyOwner: vi.fn(),
  isGitHubOrgAdmin: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
  getAuthenticatedSession: m.getAuthenticatedSession,
  assertMinRole: m.assertMinRole,
}));
vi.mock("@/lib/github", () => ({
  listTeamsForUser: m.listTeamsForUser,
  removeTeamMember: m.removeTeamMember,
  removeMember: m.removeMember,
}));
vi.mock("@/lib/audit", () => ({ logAction: m.logAction }));
vi.mock("@/lib/notify", () => ({ notifyOwner: m.notifyOwner }));
vi.mock("@/lib/roles", () => ({ isGitHubOrgAdmin: m.isGitHubOrgAdmin }));

import { POST } from "@/app/api/offboard/route";

const ADMIN = {
  session: { user: { id: "u1", githubUsername: "adminUser" }, userRole: "admin" },
  error: null,
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const req = (body: unknown): any => ({ json: async () => body });

beforeEach(() => {
  vi.clearAllMocks();
  m.getAuthenticatedSession.mockResolvedValue(ADMIN);
  m.assertMinRole.mockReturnValue(null); // passes the admin gate by default
  m.isGitHubOrgAdmin.mockResolvedValue(false);
  m.listTeamsForUser.mockResolvedValue([]);
  m.removeTeamMember.mockResolvedValue(undefined);
  m.removeMember.mockResolvedValue(undefined);
});

describe("POST /api/offboard — auth & validation", () => {
  it("returns the auth error when unauthenticated", async () => {
    m.getAuthenticatedSession.mockResolvedValue({
      session: null,
      error: { status: 401, json: async () => ({ error: "Unauthorized" }) },
    });
    const res = await POST(req({ username: "bob" }));
    expect(res.status).toBe(401);
    expect(m.listTeamsForUser).not.toHaveBeenCalled();
    expect(m.removeMember).not.toHaveBeenCalled();
  });

  it("returns 403 when caller is below admin", async () => {
    m.assertMinRole.mockReturnValue({ status: 403, json: async () => ({ error: "Forbidden" }) });
    const res = await POST(req({ username: "bob" }));
    expect(res.status).toBe(403);
    expect(m.listTeamsForUser).not.toHaveBeenCalled();
  });

  it("returns 400 when username is missing or not a string", async () => {
    expect((await POST(req({}))).status).toBe(400);
    expect((await POST(req({ username: 123 }))).status).toBe(400);
    expect(m.isGitHubOrgAdmin).not.toHaveBeenCalled();
  });
});

describe("POST /api/offboard — owner protection", () => {
  it("refuses to offboard a GitHub org admin and performs no removals", async () => {
    m.isGitHubOrgAdmin.mockResolvedValue(true);
    const res = await POST(req({ username: "owner1", removeFromOrg: true }));
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/Cannot offboard/i);
    expect(m.listTeamsForUser).not.toHaveBeenCalled();
    expect(m.removeTeamMember).not.toHaveBeenCalled();
    expect(m.removeMember).not.toHaveBeenCalled();
  });
});

describe("POST /api/offboard — removal logic", () => {
  it("removes from all teams and the org, logs success, notifies owner", async () => {
    m.listTeamsForUser.mockResolvedValue([
      { slug: "team-a", name: "Team A" },
      { slug: "team-b", name: "Team B" },
    ]);
    const res = await POST(req({ username: "bob", removeFromOrg: true }));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(m.removeTeamMember).toHaveBeenCalledTimes(2);
    expect(m.removeTeamMember).toHaveBeenCalledWith("team-a", "bob");
    expect(m.removeTeamMember).toHaveBeenCalledWith("team-b", "bob");
    expect(m.removeMember).toHaveBeenCalledExactlyOnceWith("bob");

    // 2 teams + org = 3 successful steps
    expect(body.success).toBe(3);
    expect(body.failed).toBe(0);
    expect(body.results).toHaveLength(3);

    expect(m.logAction).toHaveBeenCalledTimes(1);
    expect(m.logAction.mock.calls[0][0]).toMatchObject({
      action: "offboard_user",
      target: "bob",
      status: "success",
    });
    expect(m.notifyOwner).toHaveBeenCalledTimes(1);
  });

  it("does NOT remove from org when removeFromOrg is falsy", async () => {
    m.listTeamsForUser.mockResolvedValue([{ slug: "team-a", name: "Team A" }]);
    const res = await POST(req({ username: "bob" }));
    const body = await res.json();
    expect(m.removeMember).not.toHaveBeenCalled();
    expect(body.success).toBe(1);
    expect(body.results.some((r: { step: string }) => /organization/i.test(r.step))).toBe(false);
  });

  it("reports a failed step and marks the audit log failed on partial failure", async () => {
    m.listTeamsForUser.mockResolvedValue([
      { slug: "team-a", name: "Team A" },
      { slug: "team-b", name: "Team B" },
    ]);
    m.removeTeamMember
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("403 not a member"));

    const res = await POST(req({ username: "bob", removeFromOrg: false }));
    const body = await res.json();

    expect(body.success).toBe(1);
    expect(body.failed).toBe(1);
    const failed = body.results.find((r: { status: string }) => r.status === "failed");
    expect(failed.detail).toContain("403 not a member");
    expect(m.logAction.mock.calls[0][0]).toMatchObject({ status: "failed" });
  });

  it("treats a user with no teams (org-removal off) as a clean no-op success", async () => {
    m.listTeamsForUser.mockResolvedValue([]);
    const res = await POST(req({ username: "ghost", removeFromOrg: false }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.results).toHaveLength(0);
    expect(body.failed).toBe(0);
  });
});
