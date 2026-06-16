import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { listTeams, createTeam } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/teams — list all teams
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const teams = await listTeams();
    return NextResponse.json(teams);
  } catch (err: unknown) {
    return apiError(err, "Failed to load teams");
  }
}

// POST /api/teams — create a team
export async function POST(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { name, description, privacy, parent_team_id } = body;

  if (!name || typeof name !== "string" || name.trim().length > 100) {
    return NextResponse.json({ error: "Team name required (max 100 chars)" }, { status: 400 });
  }
  if (description && (typeof description !== "string" || description.length > 500)) {
    return NextResponse.json({ error: "Description must be under 500 characters" }, { status: 400 });
  }

  const validPrivacy = privacy === "secret" ? "secret" : "closed";

  try {
    if (await isApprovalRequired("create_team")) {
      const approval = await createApproval({
        action: "create_team",
        target: name.trim(),
        details: { privacy: validPrivacy, description: description?.trim() },
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    const parentId = parent_team_id ? Number(parent_team_id) : undefined;
    const result = await createTeam(name.trim(), description?.trim(), validPrivacy, parentId);

    await logAction({
      action: "create_team",
      target: name,
      details: { privacy: validPrivacy, description },
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} created team "${name}"`,
      "create_team",
      name
    );

    return NextResponse.json(result.data);
  } catch (err: unknown) {
    await logAction({
      action: "create_team",
      target: name,
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      status: "failed",
      panelUserId: session.user.id,
    });

    return apiError(err, "Failed to create team");
  }
}
