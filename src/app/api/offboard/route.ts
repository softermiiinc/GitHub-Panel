import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import {
  listTeamsForUser,
  removeTeamMember,
  removeMember,
} from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { apiError, safeJson } from "@/lib/api-error";
import { isGitHubOrgAdmin } from "@/lib/roles";

// POST /api/offboard — remove user from all teams and org
export async function POST(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { username, removeFromOrg } = body;

  if (!username || typeof username !== "string") {
    return NextResponse.json({ error: "Username required" }, { status: 400 });
  }

  // Cannot offboard org owners
  const isOwner = await isGitHubOrgAdmin(username);
  if (isOwner) {
    return NextResponse.json({ error: "Cannot offboard a GitHub org admin" }, { status: 400 });
  }

  try {
    const results: { step: string; status: "success" | "failed"; detail?: string }[] = [];

    // 1. Remove from all teams
    const userTeams = await listTeamsForUser(username);
    for (const team of userTeams) {
      try {
        await removeTeamMember(team.slug, username);
        results.push({ step: `Remove from team ${team.name}`, status: "success" });
      } catch (err) {
        results.push({ step: `Remove from team ${team.name}`, status: "failed", detail: err instanceof Error ? err.message : "unknown" });
      }
    }

    // 2. Remove from org (optional)
    if (removeFromOrg) {
      try {
        await removeMember(username);
        results.push({ step: "Remove from organization", status: "success" });
      } catch (err) {
        results.push({ step: "Remove from organization", status: "failed", detail: err instanceof Error ? err.message : "unknown" });
      }
    }

    const successCount = results.filter((r) => r.status === "success").length;
    const failedCount = results.filter((r) => r.status === "failed").length;

    await logAction({
      action: "offboard_user",
      target: username,
      details: {
        teams_removed: userTeams.length,
        removed_from_org: removeFromOrg,
        success: successCount,
        failed: failedCount,
      },
      status: failedCount > 0 ? "failed" : "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} offboarded ${username}: removed from ${userTeams.length} teams${removeFromOrg ? " and organization" : ""} (${successCount} success, ${failedCount} failed)`,
      "offboard_user",
      username
    );

    return NextResponse.json({ results, success: successCount, failed: failedCount });
  } catch (err: unknown) {
    return apiError(err, "Offboarding failed");
  }
}
