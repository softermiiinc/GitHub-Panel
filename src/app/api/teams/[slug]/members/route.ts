import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { listTeamMembers, addTeamMember } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/teams/[slug]/members — list team members
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { slug } = await params;

  try {
    const members = await listTeamMembers(slug);
    return NextResponse.json(members);
  } catch (err: unknown) {
    return apiError(err, "Failed to list team members");
  }
}

// PUT /api/teams/[slug]/members — add a member to the team
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { slug } = await params;
  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { username, role } = body;

  if (!username || typeof username !== "string") {
    return NextResponse.json({ error: "Username required" }, { status: 400 });
  }

  const validRole = role === "maintainer" ? "maintainer" : "member";

  try {
    if (await isApprovalRequired("add_to_team")) {
      const approval = await createApproval({
        action: "add_to_team",
        target: `${slug}/${username}`,
        details: { slug, username: username.trim(), role: validRole },
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    const result = await addTeamMember(slug, username.trim(), validRole);

    await logAction({
      action: "add_to_team",
      target: `${slug}/${username}`,
      details: { role: validRole },
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} added ${username} to team "${slug}" as ${validRole}`,
      "add_to_team",
      `${slug}/${username}`
    );

    return NextResponse.json(result.data);
  } catch (err: unknown) {
    await logAction({
      action: "add_to_team",
      target: `${slug}/${username}`,
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      status: "failed",
      panelUserId: session.user.id,
    });

    return apiError(err, "Failed to add team member");
  }
}
