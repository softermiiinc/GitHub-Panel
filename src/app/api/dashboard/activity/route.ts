import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api-error";

// GET /api/dashboard/activity — get activity data for charts
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const now = new Date();
    const fourteenDaysAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    // Actions per day (last 14 days)
    const logs = await prisma.auditLog.findMany({
      where: { createdAt: { gte: fourteenDaysAgo } },
      select: { createdAt: true, action: true },
    });

    // Group by date
    const dailyCounts = new Map<string, number>();
    const actionCounts = new Map<string, number>();

    for (let d = 0; d < 14; d++) {
      const date = new Date(now.getTime() - d * 24 * 60 * 60 * 1000);
      const key = date.toISOString().split("T")[0];
      dailyCounts.set(key, 0);
    }

    for (const log of logs) {
      const key = log.createdAt.toISOString().split("T")[0];
      dailyCounts.set(key, (dailyCounts.get(key) || 0) + 1);
      actionCounts.set(log.action, (actionCounts.get(log.action) || 0) + 1);
    }

    const dailyActivity = Array.from(dailyCounts.entries())
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const actionBreakdown = Array.from(actionCounts.entries())
      .map(([action, count]) => ({ action, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);

    return NextResponse.json({ dailyActivity, actionBreakdown });
  } catch (err: unknown) {
    return apiError(err, "Failed to load activity data");
  }
}
