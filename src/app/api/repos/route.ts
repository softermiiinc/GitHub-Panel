import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { listRepos, createRepo } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/repos — list all org repos
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const repos = await listRepos();
    return NextResponse.json(repos);
  } catch (err: unknown) {
    return apiError(err, "Failed to list repos");
  }
}

// POST /api/repos — create a new org repo (admin+)
export async function POST(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { name, description, visibility, auto_init, gitignore_template, license_template } = body;

  if (!name || typeof name !== "string" || !name.trim() || name.trim().length > 100) {
    return NextResponse.json({ error: "Repository name required (max 100 chars)" }, { status: 400 });
  }
  if (description && (typeof description !== "string" || description.length > 500)) {
    return NextResponse.json({ error: "Description must be under 500 characters" }, { status: 400 });
  }

  if (!visibility || !["public", "private", "internal"].includes(visibility)) {
    return NextResponse.json({ error: "Visibility must be public, private, or internal" }, { status: 400 });
  }

  // Only owners can create public repos
  if (visibility === "public" && session.userRole !== "owner") {
    return NextResponse.json({ error: "Only owners can create public repositories" }, { status: 403 });
  }

  try {
    const result = await createRepo({
      name: name.trim(),
      description,
      visibility,
      auto_init,
      gitignore_template,
      license_template,
    });

    await logAction({
      action: "create_repo",
      target: name.trim(),
      details: { visibility, description },
      status: "success",
      panelUserId: session.user.id,
    });

    await notifyOwner(
      `Repository "${name.trim()}" created (${visibility})`,
      "create_repo",
      name.trim()
    );

    return NextResponse.json({ success: true, repo: result.data });
  } catch (err: unknown) {
    await logAction({
      action: "create_repo",
      target: name.trim(),
      status: "failed",
      details: { error: err instanceof Error ? err.message : "Unknown error" },
      panelUserId: session.user.id,
    });
    return apiError(err, "Failed to create repository");
  }
}
