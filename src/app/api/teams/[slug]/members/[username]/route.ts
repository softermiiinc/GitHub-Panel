import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { removeTeamMember } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError } from "@/lib/api-error";

// DELETE /api/teams/[slug]/members/[username] — remove member from team
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string; username: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { slug, username } = await params;

  try {
    if (await isApprovalRequired("remove_from_team")) {
      const approval = await createApproval({
        action: "remove_from_team",
        target: `${slug}/${username}`,
        details: { slug, username },
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    await removeTeamMember(slug, username);

    await logAction({
      action: "remove_from_team",
      target: `${slug}/${username}`,
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} removed ${username} from team "${slug}"`,
      "remove_from_team",
      `${slug}/${username}`
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    await logAction({
      action: "remove_from_team",
      target: `${slug}/${username}`,
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      status: "failed",
      panelUserId: session.user.id,
    });

    return apiError(err, "Failed to remove team member");
  }
}
