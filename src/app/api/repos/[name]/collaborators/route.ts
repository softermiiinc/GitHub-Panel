import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { listRepoCollaborators, addOutsideCollaborator } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { assertRepoPermissionAllowed } from "@/lib/safety";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/repos/[name]/collaborators — list collaborators
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { name } = await params;

  try {
    const collaborators = await listRepoCollaborators(name);
    return NextResponse.json(collaborators);
  } catch (err: unknown) {
    return apiError(err, "Failed to list collaborators");
  }
}

// PUT /api/repos/[name]/collaborators — add outside collaborator
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { name } = await params;
  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { username, permission } = body;

  if (!username || typeof username !== "string") {
    return NextResponse.json({ error: "Username required" }, { status: 400 });
  }

  try {
    const validPermission = assertRepoPermissionAllowed(permission || "push", session.userRole);

    if (await isApprovalRequired("set_repo_access")) {
      const approval = await createApproval({
        action: "set_repo_access",
        target: `${name}/${username}`,
        details: { repo: name, username: username.trim(), permission: validPermission, type: "collaborator" },
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    await addOutsideCollaborator(name, username.trim(), validPermission as "pull" | "push");

    await logAction({
      action: "set_repo_access",
      target: `${name}/${username}`,
      details: { permission: validPermission, type: "collaborator" },
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} added ${username} as collaborator to ${name} with ${validPermission} access`,
      "set_repo_access",
      `${name}/${username}`
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    await logAction({
      action: "set_repo_access",
      target: `${name}/${username}`,
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      status: "failed",
      panelUserId: session.user.id,
    });

    return apiError(err, "Failed to add collaborator");
  }
}
