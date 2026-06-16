import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { removeMember } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { assertNotRemovingOwner } from "@/lib/safety";
import { notifyOwner } from "@/lib/notify";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError } from "@/lib/api-error";

// DELETE /api/members/[username] — remove a member
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { username } = await params;

  try {
    await assertNotRemovingOwner(username);

    // Check if approval is required
    if (await isApprovalRequired("remove_member")) {
      const approval = await createApproval({
        action: "remove_member",
        target: username,
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    await removeMember(username);

    await logAction({
      action: "remove_member",
      target: username,
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} removed ${username} from the organization`,
      "remove_member",
      username
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    await logAction({
      action: "remove_member",
      target: username,
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      status: "failed",
      panelUserId: session.user.id,
    });

    return apiError(err, "Failed to remove member");
  }
}
