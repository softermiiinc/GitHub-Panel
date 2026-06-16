import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { listOutsideCollaborators, removeOutsideCollaborator } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/collaborators — list all outside collaborators
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const collaborators = await listOutsideCollaborators();
    return NextResponse.json(
      collaborators.map((c) => ({
        login: c.login,
        avatar_url: c.avatar_url,
        html_url: c.html_url,
      }))
    );
  } catch (err: unknown) {
    return apiError(err, "Failed to list outside collaborators");
  }
}

// DELETE /api/collaborators — remove an outside collaborator
export async function DELETE(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { username } = body;

  if (!username || typeof username !== "string") {
    return NextResponse.json({ error: "Username is required" }, { status: 400 });
  }

  try {
    await removeOutsideCollaborator(username);

    await logAction({
      action: "remove_outside_collaborator",
      target: username,
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} removed outside collaborator "${username}"`,
      "remove_outside_collaborator",
      username
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    await logAction({
      action: "remove_outside_collaborator",
      target: username,
      status: "failed",
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      panelUserId: session.user.id,
    });
    return apiError(err, "Failed to remove outside collaborator");
  }
}
