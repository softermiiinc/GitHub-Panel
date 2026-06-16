import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { listMembers, inviteMember, checkSeatAvailability } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { assertNotPromotingToOwner } from "@/lib/safety";
import { notifyOwner } from "@/lib/notify";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError, safeJson } from "@/lib/api-error";

const GITHUB_USERNAME_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;

// GET /api/members — list all org members
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const members = await listMembers();
    return NextResponse.json(members);
  } catch (err: unknown) {
    return apiError(err, "Operation failed");
  }
}

// POST /api/members — invite a new member
export async function POST(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { username } = body;

  if (!username || typeof username !== "string") {
    return NextResponse.json({ error: "Username required" }, { status: 400 });
  }

  const trimmed = username.trim();

  if (!GITHUB_USERNAME_RE.test(trimmed)) {
    return NextResponse.json(
      { error: "Invalid GitHub username format" },
      { status: 400 }
    );
  }

  try {
    assertNotPromotingToOwner("member");

    // Check seat availability before inviting
    const seats = await checkSeatAvailability();
    if (!seats.available) {
      return NextResponse.json({ error: seats.message }, { status: 400 });
    }

    if (await isApprovalRequired("invite_member")) {
      const approval = await createApproval({
        action: "invite_member",
        target: trimmed,
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    const result = await inviteMember(trimmed);

    await logAction({
      action: "invite_member",
      target: trimmed,
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} invited ${trimmed} to the organization`,
      "invite_member",
      trimmed
    );

    return NextResponse.json(result.data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";

    await logAction({
      action: "invite_member",
      target: trimmed,
      details: { error: message },
      status: "failed",
      panelUserId: session.user.id,
    });

    return apiError(err, "Failed to invite member");
  }
}
