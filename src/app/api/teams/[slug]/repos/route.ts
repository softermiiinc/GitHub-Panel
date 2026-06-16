import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { listTeamRepos, addTeamRepo } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { assertRepoPermissionAllowed } from "@/lib/safety";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/teams/[slug]/repos — list repos for this team
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { slug } = await params;

  try {
    const repos = await listTeamRepos(slug);
    return NextResponse.json(repos);
  } catch (err: unknown) {
    return apiError(err, "Failed to list team repos");
  }
}

// PUT /api/teams/[slug]/repos — add repo to team with permission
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
  const { repo, permission } = body;

  if (!repo || typeof repo !== "string") {
    return NextResponse.json({ error: "Repo name required" }, { status: 400 });
  }

  try {
    const validPermission = assertRepoPermissionAllowed(permission || "push", session.userRole);

    if (await isApprovalRequired("set_repo_access")) {
      const approval = await createApproval({
        action: "set_repo_access",
        target: `${slug}/${repo}`,
        details: { slug, repo: repo.trim(), permission: validPermission },
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    await addTeamRepo(slug, repo.trim(), validPermission);

    await logAction({
      action: "set_repo_access",
      target: `${slug}/${repo}`,
      details: { permission: validPermission },
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} granted team "${slug}" ${validPermission} access to ${repo}`,
      "set_repo_access",
      `${slug}/${repo}`
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    await logAction({
      action: "set_repo_access",
      target: `${slug}/${repo}`,
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      status: "failed",
      panelUserId: session.user.id,
    });

    return apiError(err, "Failed to add repo to team");
  }
}
