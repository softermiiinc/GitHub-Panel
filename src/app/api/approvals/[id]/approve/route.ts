import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { executeApproval } from "@/lib/approvals";
import { notifyOwner } from "@/lib/notify";
import { apiError } from "@/lib/api-error";

// POST /api/approvals/[id]/approve — approve and execute a pending action
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { id } = await params;

  try {
    const approval = await executeApproval(id, session.user.id);

    await notifyOwner(
      `${session.user.githubUsername} approved ${approval.action} on ${approval.target}`,
      "approval_approved",
      approval.target
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return apiError(err, "Failed to approve action");
  }
}
