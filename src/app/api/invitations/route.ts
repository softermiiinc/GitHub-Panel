import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { listPendingInvitations, cancelInvitation } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/invitations — list pending invitations
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const invitations = await listPendingInvitations();
    return NextResponse.json(invitations);
  } catch (err: unknown) {
    return apiError(err, "Failed to list invitations");
  }
}

// DELETE /api/invitations — cancel a pending invitation
export async function DELETE(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { invitationId } = body;

  if (!invitationId || typeof invitationId !== "number" || invitationId <= 0) {
    return NextResponse.json(
      { error: "invitationId (positive number) required" },
      { status: 400 }
    );
  }

  try {
    if (await isApprovalRequired("cancel_invitation")) {
      const approval = await createApproval({
        action: "cancel_invitation",
        target: String(invitationId),
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    await cancelInvitation(invitationId);

    await logAction({
      action: "cancel_invitation",
      target: String(invitationId),
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} cancelled invitation ${invitationId}`,
      "cancel_invitation",
      String(invitationId)
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    await logAction({
      action: "cancel_invitation",
      target: String(invitationId),
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      status: "failed",
      panelUserId: session.user.id,
    });

    return apiError(err, "Failed to cancel invitation");
  }
}
