import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { logAction } from "@/lib/audit";
import { safeJson } from "@/lib/api-error";

type Params = { params: Promise<{ id: string }> };

// GET /api/access-reviews/[id] — single cycle with entries
export async function GET(_req: Request, { params }: Params) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { id } = await params;

  const cycle = await prisma.accessReviewCycle.findUnique({
    where: { id },
    include: {
      entries: {
        orderBy: { username: "asc" },
      },
    },
  });

  if (!cycle) {
    return NextResponse.json({ error: "Review cycle not found" }, { status: 404 });
  }

  return NextResponse.json(cycle);
}

// PATCH /api/access-reviews/[id] — update cycle status
export async function PATCH(req: NextRequest, { params }: Params) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  const { id } = await params;
  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { status } = body;

  if (!status || !["completed", "cancelled"].includes(status)) {
    return NextResponse.json({ error: "Status must be completed or cancelled" }, { status: 400 });
  }

  await prisma.accessReviewCycle.update({
    where: { id },
    data: {
      status,
      completedAt: status === "completed" ? new Date() : undefined,
    },
  });

  await logAction({
    action: `${status}_access_review`,
    target: id,
    status: "success",
    panelUserId: session.user.id,
  });

  return NextResponse.json({ success: true });
}
