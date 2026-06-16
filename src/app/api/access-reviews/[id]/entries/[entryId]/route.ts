import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { logAction } from "@/lib/audit";
import { safeJson } from "@/lib/api-error";

type Params = { params: Promise<{ id: string; entryId: string }> };

// PATCH /api/access-reviews/[id]/entries/[entryId] — update entry decision
export async function PATCH(req: NextRequest, { params }: Params) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  const { id, entryId } = await params;
  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { decision, notes } = body;

  if (!decision || !["confirmed", "revoked"].includes(decision)) {
    return NextResponse.json({ error: "Decision must be confirmed or revoked" }, { status: 400 });
  }

  if (notes && (typeof notes !== "string" || notes.length > 500)) {
    return NextResponse.json({ error: "Notes must be under 500 characters" }, { status: 400 });
  }

  // Validate entry belongs to the specified cycle
  const existing = await prisma.accessReviewEntry.findFirst({
    where: { id: entryId, cycleId: id },
  });
  if (!existing) {
    return NextResponse.json({ error: "Entry not found in this review cycle" }, { status: 404 });
  }

  const entry = await prisma.accessReviewEntry.update({
    where: { id: entryId },
    data: {
      decision,
      notes: notes || null,
      reviewedBy: session.user.githubUsername,
      reviewedAt: new Date(),
    },
  });

  await logAction({
    action: `access_review_${decision}`,
    target: entry.username,
    details: { cycleId: id, entryId, notes: notes || undefined },
    status: "success",
    panelUserId: session.user.id,
  });

  return NextResponse.json({ success: true });
}
