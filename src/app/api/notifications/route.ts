import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { prisma } from "@/lib/db";

// GET /api/notifications — list notification history (owner/admin)
export async function GET(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const url = new URL(req.url);
  const status = url.searchParams.get("status");
  const parsedLimit = parseInt(url.searchParams.get("limit") || "100", 10);
  const limit = Math.min((!isNaN(parsedLimit) && parsedLimit > 0) ? parsedLimit : 100, 500);
  const parsedOffset = parseInt(url.searchParams.get("offset") || "0", 10);
  const offset = (!isNaN(parsedOffset) && parsedOffset >= 0) ? parsedOffset : 0;

  const where = status ? { status } : {};

  const [logs, total] = await Promise.all([
    prisma.notificationLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: limit,
      skip: offset,
    }),
    prisma.notificationLog.count({ where }),
  ]);

  return NextResponse.json({ logs, total });
}
