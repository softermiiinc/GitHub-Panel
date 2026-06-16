import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/server", () => ({
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => body,
    }),
  },
}));

const m = vi.hoisted(() => ({
  getAuthenticatedSession: vi.fn(),
  assertMinRole: vi.fn(),
  getSetting: vi.fn(),
  setSetting: vi.fn(),
  addTeamMember: vi.fn(),
  logAction: vi.fn(),
  notifyOwner: vi.fn(),
}));

vi.mock("@/lib/session", () => ({
  getAuthenticatedSession: m.getAuthenticatedSession,
  assertMinRole: m.assertMinRole,
}));
vi.mock("@/lib/settings", () => ({ getSetting: m.getSetting, setSetting: m.setSetting }));
vi.mock("@/lib/github", () => ({ addTeamMember: m.addTeamMember }));
vi.mock("@/lib/audit", () => ({ logAction: m.logAction }));
vi.mock("@/lib/notify", () => ({ notifyOwner: m.notifyOwner }));

import { GET, POST, DELETE } from "@/app/api/templates/route";

const ADMIN = {
  session: { user: { id: "u1", githubUsername: "adminUser" }, userRole: "admin" },
  error: null,
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const req = (body: unknown): any => ({ json: async () => body });

const TEMPLATE = {
  id: "t1",
  name: "Frontend Dev",
  description: "",
  teams: [
    { slug: "frontend", role: "member" },
    { slug: "designers", role: "maintainer" },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  m.getAuthenticatedSession.mockResolvedValue(ADMIN);
  m.assertMinRole.mockReturnValue(null);
  m.getSetting.mockResolvedValue(JSON.stringify([TEMPLATE]));
  m.setSetting.mockResolvedValue(undefined);
  m.addTeamMember.mockResolvedValue(undefined);
});

describe("GET /api/templates", () => {
  it("returns the auth error when unauthenticated", async () => {
    m.getAuthenticatedSession.mockResolvedValue({
      session: null,
      error: { status: 401, json: async () => ({ error: "Unauthorized" }) },
    });
    expect((await GET()).status).toBe(401);
  });

  it("returns parsed templates", async () => {
    const res = await GET();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([TEMPLATE]);
  });

  it("returns [] when no templates are stored", async () => {
    m.getSetting.mockResolvedValue(null);
    expect(await (await GET()).json()).toEqual([]);
  });

  it("returns [] when stored value is corrupt JSON", async () => {
    m.getSetting.mockResolvedValue("{not json");
    expect(await (await GET()).json()).toEqual([]);
  });
});

describe("POST /api/templates — create", () => {
  it("returns 403 below admin", async () => {
    m.assertMinRole.mockReturnValue({ status: 403, json: async () => ({ error: "Forbidden" }) });
    const res = await POST(req({ name: "X", teams: [{ slug: "a", role: "member" }] }));
    expect(res.status).toBe(403);
    expect(m.setSetting).not.toHaveBeenCalled();
  });

  it("returns 400 when name or teams are missing", async () => {
    expect((await POST(req({ teams: [{ slug: "a", role: "member" }] }))).status).toBe(400);
    expect((await POST(req({ name: "X" }))).status).toBe(400);
    expect((await POST(req({ name: "X", teams: [] }))).status).toBe(400);
    expect(m.setSetting).not.toHaveBeenCalled();
  });

  it("creates a template, persists it, and returns it with an id", async () => {
    m.getSetting.mockResolvedValue("[]");
    const teams = [{ slug: "frontend", role: "member" }];
    const res = await POST(req({ name: "FE", description: "desc", teams }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ name: "FE", description: "desc", teams });
    expect(typeof body.id).toBe("string");

    // persisted array contains exactly the new template
    expect(m.setSetting).toHaveBeenCalledTimes(1);
    const [key, saved] = m.setSetting.mock.calls[0];
    expect(key).toBe("onboarding_templates");
    expect(JSON.parse(saved)).toHaveLength(1);
    expect(JSON.parse(saved)[0].name).toBe("FE");
  });
});

describe("POST /api/templates — apply", () => {
  it("returns 400 when templateId or username missing", async () => {
    expect((await POST(req({ action: "apply", username: "bob" }))).status).toBe(400);
    expect((await POST(req({ action: "apply", templateId: "t1" }))).status).toBe(400);
    expect(m.addTeamMember).not.toHaveBeenCalled();
  });

  it("returns 404 for an unknown template", async () => {
    const res = await POST(req({ action: "apply", templateId: "nope", username: "bob" }));
    expect(res.status).toBe(404);
    expect(m.addTeamMember).not.toHaveBeenCalled();
  });

  it("adds the user to every team in the template, logs and notifies", async () => {
    const res = await POST(req({ action: "apply", templateId: "t1", username: "bob" }));
    expect(res.status).toBe(200);
    const body = await res.json();

    expect(m.addTeamMember).toHaveBeenCalledTimes(2);
    expect(m.addTeamMember).toHaveBeenCalledWith("frontend", "bob", "member");
    expect(m.addTeamMember).toHaveBeenCalledWith("designers", "bob", "maintainer");

    expect(body).toEqual({ success: 2, failed: 0, total: 2 });
    expect(m.logAction.mock.calls[0][0]).toMatchObject({
      action: "apply_onboarding_template",
      target: "bob",
      status: "success",
    });
    expect(m.notifyOwner).toHaveBeenCalledTimes(1);
  });

  it("counts partial failures without aborting the whole apply", async () => {
    m.addTeamMember
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error("team not found"));
    const res = await POST(req({ action: "apply", templateId: "t1", username: "bob" }));
    const body = await res.json();
    expect(body).toEqual({ success: 1, failed: 1, total: 2 });
    // still records the action
    expect(m.logAction).toHaveBeenCalledTimes(1);
  });
});

describe("DELETE /api/templates", () => {
  it("returns 403 below admin", async () => {
    m.assertMinRole.mockReturnValue({ status: 403, json: async () => ({ error: "Forbidden" }) });
    expect((await DELETE(req({ templateId: "t1" }))).status).toBe(403);
    expect(m.setSetting).not.toHaveBeenCalled();
  });

  it("returns 400 when templateId is missing", async () => {
    expect((await DELETE(req({}))).status).toBe(400);
    expect(m.setSetting).not.toHaveBeenCalled();
  });

  it("removes the template and persists the remaining set", async () => {
    m.getSetting.mockResolvedValue(
      JSON.stringify([TEMPLATE, { ...TEMPLATE, id: "t2", name: "Backend" }])
    );
    const res = await DELETE(req({ templateId: "t1" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ success: true });

    const [, saved] = m.setSetting.mock.calls[0];
    const remaining = JSON.parse(saved);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe("t2");
  });
});
