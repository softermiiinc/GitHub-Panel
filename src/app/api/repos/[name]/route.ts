import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { updateRepoVisibility, archiveRepo, updateRepoSettings } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { isApprovalRequired, createApproval } from "@/lib/approvals";
import { apiError, safeJson } from "@/lib/api-error";

// PATCH /api/repos/[name] — update repo (visibility, archive)
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { name } = await params;
  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;

  try {
    if (body.visibility !== undefined) {
      const makingPublic = body.visibility === "public";

      if (makingPublic) {
        // Owner can do it directly. Non-owner admins go through approval.
        if (session.userRole !== "owner") {
          const adminRoleError = assertMinRole(session.userRole, "admin");
          if (adminRoleError) return adminRoleError;

          if (await isApprovalRequired("update_repo")) {
            const approval = await createApproval({
              action: "update_repo",
              target: name,
              details: { visibility: "public" },
              requestedBy: session.user.id,
              requestedByUsername: session.user.githubUsername,
            });
            return NextResponse.json({ pending: true, approvalId: approval.id });
          }
          // If approval not configured for this action, block non-owners
          return NextResponse.json(
            { error: "Only owners can make repositories public. Enable approval for this action in settings." },
            { status: 403 }
          );
        }
      } else {
        const adminRoleError = assertMinRole(session.userRole, "admin");
        if (adminRoleError) return adminRoleError;
      }

      const isPrivate = body.visibility === "private";
      await updateRepoVisibility(name, isPrivate);

      await logAction({
        action: "update_repo",
        target: name,
        details: { visibility: body.visibility },
        status: "success",
        panelUserId: session.user.id,
      });

      await notifyOwner(
        `${session.user.githubUsername} changed ${name} visibility to ${body.visibility}`,
        "update_repo",
        name
      );
    }

    if (body.archived !== undefined) {
      const adminRoleError = assertMinRole(session.userRole, "admin");
      if (adminRoleError) return adminRoleError;

      await archiveRepo(name, body.archived);

      await logAction({
        action: body.archived ? "archive_repo" : "unarchive_repo",
        target: name,
        status: "success",
        panelUserId: session.user.id,
      });

      await notifyOwner(
        `${session.user.githubUsername} ${body.archived ? "archived" : "unarchived"} ${name}`,
        body.archived ? "archive_repo" : "unarchive_repo",
        name
      );
    }

    if (body.description !== undefined || body.homepage !== undefined) {
      const adminRoleError = assertMinRole(session.userRole, "admin");
      if (adminRoleError) return adminRoleError;

      const updates: { description?: string; homepage?: string } = {};
      if (body.description !== undefined) updates.description = body.description;
      if (body.homepage !== undefined) updates.homepage = body.homepage;

      await updateRepoSettings(name, updates);

      await logAction({
        action: "update_repo",
        target: name,
        details: updates,
        status: "success",
        panelUserId: session.user.id,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return apiError(err, "Failed to update repository");
  }
}
