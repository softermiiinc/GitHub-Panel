import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { removeCollaborator } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError } from "@/lib/api-error";

// DELETE /api/repos/[name]/collaborators/[username] — remove collaborator
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string; username: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { name, username } = await params;

  try {
    if (await isApprovalRequired("set_repo_access")) {
      const approval = await createApproval({
        action: "set_repo_access",
        target: `${name}/${username}`,
        details: { repo: name, username, action: "removed_collaborator", type: "collaborator" },
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    await removeCollaborator(name, username);

    await logAction({
      action: "set_repo_access",
      target: `${name}/${username}`,
      details: { action: "removed_collaborator" },
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} removed collaborator ${username} from ${name}`,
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

    return apiError(err, "Failed to remove collaborator");
  }
}
