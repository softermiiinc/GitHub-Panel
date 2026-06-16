import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { Octokit } from "@octokit/rest";
import { apiError } from "@/lib/api-error";
import { checkPatHealth } from "@/lib/pat-health";

// GET /api/dashboard — aggregated dashboard data
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    // Parallel: rate limit, org info, recent logins, action counts, top users
    const [rateLimit, orgInfo, recentLogins, actionsToday, topUsersThisWeek] =
      await Promise.all([
        // GitHub API rate limit
        getRateLimit(),
        // Org info
        getOrgInfo(),
        // Recent panel logins (last 5)
        prisma.panelUser.findMany({
          where: { lastLoginAt: { not: null } },
          orderBy: { lastLoginAt: "desc" },
          take: 5,
          select: { githubUsername: true, lastLoginAt: true },
        }),
        // Actions today
        prisma.auditLog.count({
          where: { createdAt: { gte: todayStart } },
        }),
        // Most active users this week
        prisma.auditLog.groupBy({
          by: ["panelUserId"],
          where: { createdAt: { gte: weekAgo } },
          _count: { id: true },
          orderBy: { _count: { id: "desc" } },
          take: 5,
        }),
      ]);

    // Resolve top user names
    const topUserIds = topUsersThisWeek.map((u) => u.panelUserId);
    const topUserNames = topUserIds.length > 0
      ? await prisma.panelUser.findMany({
          where: { id: { in: topUserIds } },
          select: { id: true, githubUsername: true },
        })
      : [];
    const nameMap = new Map(topUserNames.map((u) => [u.id, u.githubUsername]));

    // Check PAT health (non-blocking — if it fails, skip)
    let patHealth = null;
    if (session.userRole === "owner") {
      try { patHealth = await checkPatHealth(); } catch { /* silent */ }
    }

    return NextResponse.json({
      rateLimit,
      org: orgInfo,
      recentLogins,
      actionsToday,
      topUsersThisWeek: topUsersThisWeek.map((u) => ({
        username: nameMap.get(u.panelUserId) || u.panelUserId,
        actions: u._count.id,
      })),
      currentUser: {
        role: session.userRole,
        username: session.user.githubUsername,
      },
      patHealth,
    });
  } catch (err: unknown) {
    return apiError(err, "Failed to load dashboard data");
  }
}

async function getRateLimit() {
  try {
    if (!process.env.GITHUB_PAT) return null;
    const octokit = new Octokit({ auth: process.env.GITHUB_PAT });
    const { data } = await octokit.rest.rateLimit.get();
    return {
      limit: data.rate.limit,
      remaining: data.rate.remaining,
      reset: new Date(data.rate.reset * 1000).toISOString(),
    };
  } catch {
    return null;
  }
}

async function getOrgInfo() {
  try {
    if (!process.env.GITHUB_PAT || !process.env.GITHUB_ORG) return null;
    const octokit = new Octokit({ auth: process.env.GITHUB_PAT });
    const { data } = await octokit.rest.orgs.get({ org: process.env.GITHUB_ORG });
    return {
      name: data.name || data.login,
      plan: data.plan?.name || "unknown",
      seats: data.plan?.filled_seats,
      totalSeats: data.plan?.seats,
      twoFactorRequired: data.two_factor_requirement_enabled,
    };
  } catch {
    return null;
  }
}
