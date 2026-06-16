import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { listRepos, addTeamRepo } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { apiError, safeJson } from "@/lib/api-error";

// POST /api/teams/[slug]/sync-repos — add team to ALL org repos with given permission
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  // Owner only — this is a powerful bulk action
  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  const { slug } = await params;
  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { permission } = body;

  const validPermission = permission || "admin";
  if (!["pull", "push", "triage", "maintain", "admin"].includes(validPermission)) {
    return NextResponse.json({ error: "Invalid permission" }, { status: 400 });
  }

  try {
    const repos = await listRepos();
    let success = 0;
    let failed = 0;

    for (const repo of repos) {
      try {
        await addTeamRepo(slug, repo.name, validPermission);
        success++;
      } catch {
        failed++;
      }
    }

    await logAction({
      action: "sync_team_repos",
      target: slug,
      details: { permission: validPermission, total: repos.length, success, failed },
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} synced team "${slug}" to all ${repos.length} repos with ${validPermission} permission (${success} success, ${failed} failed)`,
      "sync_team_repos",
      slug
    );

    return NextResponse.json({ success, failed, total: repos.length });
  } catch (err: unknown) {
    return apiError(err, "Failed to sync team repos");
  }
}
