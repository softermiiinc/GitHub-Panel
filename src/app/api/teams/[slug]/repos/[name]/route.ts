import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { removeTeamRepo } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError } from "@/lib/api-error";

// DELETE /api/teams/[slug]/repos/[name] — remove repo from team
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string; name: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { slug, name } = await params;

  try {
    if (await isApprovalRequired("set_repo_access")) {
      const approval = await createApproval({
        action: "set_repo_access",
        target: `${slug}/${name}`,
        details: { slug, repo: name, action: "removed" },
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    await removeTeamRepo(slug, name);

    await logAction({
      action: "set_repo_access",
      target: `${slug}/${name}`,
      details: { action: "removed" },
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} removed team "${slug}" access to ${name}`,
      "set_repo_access",
      `${slug}/${name}`
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    await logAction({
      action: "set_repo_access",
      target: `${slug}/${name}`,
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      status: "failed",
      panelUserId: session.user.id,
    });

    return apiError(err, "Failed to remove repo from team");
  }
}
