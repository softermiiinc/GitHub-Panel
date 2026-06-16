import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { getBranchProtection, updateBranchProtection, deleteBranchProtection } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { apiError, safeJson } from "@/lib/api-error";

type Params = { params: Promise<{ name: string; branch: string }> };

// GET /api/repos/[name]/branches/[branch]/protection
export async function GET(_req: Request, { params }: Params) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { name, branch } = await params;

  try {
    const result = await getBranchProtection(name, branch);
    const d = result.data;
    return NextResponse.json({
      required_pull_request_reviews: d.required_pull_request_reviews
        ? {
            required_approving_review_count:
              d.required_pull_request_reviews.required_approving_review_count ?? 0,
            dismiss_stale_reviews:
              d.required_pull_request_reviews.dismiss_stale_reviews ?? false,
          }
        : null,
      required_status_checks: d.required_status_checks
        ? {
            strict: d.required_status_checks.strict,
            contexts: d.required_status_checks.contexts,
          }
        : null,
      enforce_admins: d.enforce_admins?.enabled ?? false,
      allow_force_pushes: d.allow_force_pushes?.enabled ?? false,
      allow_deletions: d.allow_deletions?.enabled ?? false,
      required_linear_history: d.required_linear_history?.enabled ?? false,
    });
  } catch (err: unknown) {
    // 404 means no protection set
    if (err instanceof Error && err.message.includes("not found")) {
      return NextResponse.json(null);
    }
    return apiError(err, "Failed to get branch protection");
  }
}

// PUT /api/repos/[name]/branches/[branch]/protection
export async function PUT(req: NextRequest, { params }: Params) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { name, branch } = await params;
  const { data: rules, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;

  try {
    await updateBranchProtection(name, branch, {
      required_pull_request_reviews: rules.required_pull_request_reviews || null,
      required_status_checks: rules.required_status_checks || null,
      enforce_admins: rules.enforce_admins ?? false,
      restrictions: null,
      allow_force_pushes: rules.allow_force_pushes ?? false,
      allow_deletions: rules.allow_deletions ?? false,
      required_linear_history: rules.required_linear_history ?? false,
    });

    await logAction({
      action: "update_branch_protection",
      target: `${name}/${branch}`,
      details: rules,
      status: "success",
      panelUserId: session.user.id,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return apiError(err, "Failed to update branch protection");
  }
}

// DELETE /api/repos/[name]/branches/[branch]/protection
export async function DELETE(_req: Request, { params }: Params) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  const { name, branch } = await params;

  try {
    await deleteBranchProtection(name, branch);

    await logAction({
      action: "remove_branch_protection",
      target: `${name}/${branch}`,
      status: "success",
      panelUserId: session.user.id,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return apiError(err, "Failed to remove branch protection");
  }
}
