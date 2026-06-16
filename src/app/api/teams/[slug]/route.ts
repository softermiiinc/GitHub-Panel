import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { deleteTeam, updateTeam } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError, safeJson } from "@/lib/api-error";

// PATCH /api/teams/[slug] — update team name/description/privacy
export async function PATCH(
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
  const { name, description, privacy } = body;

  const updates: { name?: string; description?: string; privacy?: "closed" | "secret" } = {};
  if (name) updates.name = name;
  if (description !== undefined) updates.description = description;
  if (privacy === "closed" || privacy === "secret") updates.privacy = privacy;

  try {
    const result = await updateTeam(slug, updates);

    await logAction({
      action: "update_team",
      target: slug,
      details: updates,
      status: "success",
      panelUserId: session.user.id,
    });

    return NextResponse.json(result.data);
  } catch (err: unknown) {
    return apiError(err, "Failed to update team");
  }
}

// DELETE /api/teams/[slug] — delete a team
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { slug } = await params;

  try {
    // Check if approval is required
    if (await isApprovalRequired("delete_team")) {
      const approval = await createApproval({
        action: "delete_team",
        target: slug,
        requestedBy: session.user.id,
        requestedByUsername: session.user.githubUsername,
      });
      return NextResponse.json({ pending: true, approvalId: approval.id });
    }

    await deleteTeam(slug);

    await logAction({
      action: "delete_team",
      target: slug,
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `${session.user.githubUsername} deleted team "${slug}"`,
      "delete_team",
      slug
    );

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    await logAction({
      action: "delete_team",
      target: slug,
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      status: "failed",
      panelUserId: session.user.id,
    });

    return apiError(err, "Failed to delete team");
  }
}
