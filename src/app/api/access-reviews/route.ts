import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { listMembers } from "@/lib/github";
import { logAction } from "@/lib/audit";
import { apiError, safeJson } from "@/lib/api-error";

// GET /api/access-reviews — list all review cycles
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const cycles = await prisma.accessReviewCycle.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      entries: {
        select: { decision: true },
      },
    },
  });

  return NextResponse.json(
    cycles.map((c) => ({
      id: c.id,
      name: c.name,
      status: c.status,
      createdBy: c.createdBy,
      createdAt: c.createdAt,
      completedAt: c.completedAt,
      totalEntries: c.entries.length,
      pending: c.entries.filter((e) => e.decision === "pending").length,
      confirmed: c.entries.filter((e) => e.decision === "confirmed").length,
      revoked: c.entries.filter((e) => e.decision === "revoked").length,
    }))
  );
}

// POST /api/access-reviews — create a new review cycle
export async function POST(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { name } = body;

  if (!name || typeof name !== "string" || !name.trim()) {
    return NextResponse.json({ error: "Review cycle name is required" }, { status: 400 });
  }

  try {
    // Get current org members to populate entries
    const members = await listMembers();

    const cycle = await prisma.accessReviewCycle.create({
      data: {
        name: name.trim(),
        createdBy: session.user.githubUsername,
        entries: {
          create: members.map((m) => ({
            username: m.login,
          })),
        },
      },
    });

    await logAction({
      action: "create_access_review",
      target: cycle.id,
      details: { name: name.trim(), memberCount: members.length },
      status: "success",
      panelUserId: session.user.id,
    });

    return NextResponse.json({ id: cycle.id, entryCount: members.length });
  } catch (err: unknown) {
    return apiError(err, "Failed to create access review cycle");
  }
}
