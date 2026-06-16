import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { listMembers, listRepos } from "@/lib/github";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api-error";

// GET /api/security/stale — detect stale repos and users without recent panel activity
export async function GET(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const url = new URL(req.url);
  const rawUserDays = parseInt(url.searchParams.get("userDays") || "90", 10);
  const userThresholdDays = Math.min(Math.max(1, isNaN(rawUserDays) ? 90 : rawUserDays), 3650);
  const rawRepoDays = parseInt(url.searchParams.get("repoDays") || "180", 10);
  const repoThresholdDays = Math.min(Math.max(1, isNaN(rawRepoDays) ? 180 : rawRepoDays), 3650);

  try {
    const [members, repos] = await Promise.all([
      listMembers(),
      listRepos(),
    ]);

    const now = Date.now();

    // Stale repos: no push activity in Y days (uses GitHub's pushed_at — accurate)
    const staleRepos = repos
      .filter((r) => {
        if (r.archived) return false; // skip archived repos
        if (!r.pushed_at) return true;
        const daysSince = (now - new Date(r.pushed_at).getTime()) / (1000 * 60 * 60 * 24);
        return daysSince > repoThresholdDays;
      })
      .map((r) => ({
        name: r.name,
        visibility: r.visibility,
        lastPushed: r.pushed_at,
        daysSincePush: r.pushed_at
          ? Math.floor((now - new Date(r.pushed_at).getTime()) / (1000 * 60 * 60 * 24))
          : null,
        archived: r.archived,
      }))
      .sort((a, b) => (a.daysSincePush ?? 9999) - (b.daysSincePush ?? 9999))
      .reverse();

    // Stale users: check panel audit log for last action by each member
    // This tracks panel activity (not GitHub commits) — for commit activity, use member detail page
    const thresholdDate = new Date(now - userThresholdDays * 24 * 60 * 60 * 1000);
    // Get last panel login per user
    const panelUsers = await prisma.panelUser.findMany({
      select: { githubUsername: true, lastLoginAt: true },
    });

    const lastLoginMap = new Map<string, Date | null>();
    for (const pu of panelUsers) {
      lastLoginMap.set(pu.githubUsername.toLowerCase(), pu.lastLoginAt);
    }

    // Members who are org members but have never logged into the panel,
    // or haven't logged in within the threshold
    const staleUsers = members
      .filter((m) => {
        const login = m.login.toLowerCase();
        const lastLogin = lastLoginMap.get(login);
        if (!lastLogin) return true; // never logged into panel
        return lastLogin < thresholdDate;
      })
      .map((m) => {
        const lastLogin = lastLoginMap.get(m.login.toLowerCase());
        return {
          login: m.login,
          avatar_url: m.avatar_url,
          lastPanelLogin: lastLogin?.toISOString() || null,
          daysSinceLogin: lastLogin
            ? Math.floor((now - lastLogin.getTime()) / (1000 * 60 * 60 * 24))
            : null,
          neverLoggedIn: !lastLogin,
        };
      })
      .sort((a, b) => {
        if (a.neverLoggedIn && !b.neverLoggedIn) return -1;
        if (!a.neverLoggedIn && b.neverLoggedIn) return 1;
        return (b.daysSinceLogin ?? 9999) - (a.daysSinceLogin ?? 9999);
      });

    return NextResponse.json({
      staleUsers,
      staleRepos,
      thresholds: { userDays: userThresholdDays, repoDays: repoThresholdDays },
      scannedAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    return apiError(err, "Failed to detect stale access");
  }
}
