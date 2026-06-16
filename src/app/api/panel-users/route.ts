import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { isGitHubOrgAdmin } from "@/lib/roles";
import { logSensitiveRead, logAction } from "@/lib/audit";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/panel-users — list all panel users with roles
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const users = await prisma.panelUser.findMany({
    orderBy: { githubUsername: "asc" },
    select: {
      id: true,
      githubUsername: true,
      name: true,
      email: true,
      role: true,
      active: true,
      lastLoginAt: true,
    },
  });

  // Mark which users are GitHub org admins (owners)
  const enriched = await Promise.all(
    users.map(async (user) => {
      const isOrgAdmin = await isGitHubOrgAdmin(user.githubUsername);
      return {
        ...user,
        effectiveRole: isOrgAdmin ? "owner" : user.role,
        isGitHubOrgAdmin: isOrgAdmin,
      };
    })
  );

  logSensitiveRead(session.user.id, "view_panel_users", "all");
  return NextResponse.json(enriched);
}

// PUT /api/panel-users — update a user's role (owner only)
export async function PUT(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { userId, role } = body;

  if (!userId || !role || !["admin", "viewer"].includes(role)) {
    return NextResponse.json({ error: "userId and role (admin/viewer) required" }, { status: 400 });
  }

  // Cannot change role of GitHub org admins — they're always owners
  const user = await prisma.panelUser.findUnique({ where: { id: userId } });
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const isOrgAdmin = await isGitHubOrgAdmin(user.githubUsername);
  if (isOrgAdmin) {
    return NextResponse.json(
      { error: "Cannot change role of GitHub org admins — they are always owners" },
      { status: 403 }
    );
  }

  await prisma.panelUser.update({
    where: { id: userId },
    data: { role },
  });

  return NextResponse.json({ success: true });
}

// PATCH /api/panel-users — toggle user active status (owner only)
export async function PATCH(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  const { data: body2, error: jsonError2 } = await safeJson(req);
  if (jsonError2) return jsonError2;
  const { userId, active } = body2;

  if (!userId || typeof active !== "boolean") {
    return NextResponse.json({ error: "userId and active (boolean) required" }, { status: 400 });
  }

  // Cannot deactivate yourself
  if (userId === session.user.id) {
    return NextResponse.json({ error: "Cannot deactivate your own account" }, { status: 400 });
  }

  try {
    await prisma.panelUser.update({
      where: { id: userId },
      data: { active },
    });

    await logAction({
      action: active ? "reactivate_user" : "deactivate_user",
      target: userId,
      status: "success",
      panelUserId: session.user.id,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return apiError(err, "Failed to update user status");
  }
}
