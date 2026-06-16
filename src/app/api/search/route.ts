import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { listMembers, listTeams, listRepos } from "@/lib/github";
import { apiError } from "@/lib/api-error";

// GET /api/search?q=query — search across members, teams, repos
export async function GET(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const q = (req.nextUrl.searchParams.get("q") || "").toLowerCase().trim();
  if (!q || q.length < 2) {
    return NextResponse.json({ members: [], teams: [], repos: [] });
  }

  try {
    const [members, teams, repos] = await Promise.all([
      listMembers(),
      listTeams(),
      listRepos(),
    ]);

    return NextResponse.json({
      members: members
        .filter((m) => m.login.toLowerCase().includes(q))
        .slice(0, 5)
        .map((m) => ({ login: m.login, avatar_url: m.avatar_url, role_name: m.role_name })),
      teams: teams
        .filter((t) => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q))
        .slice(0, 5)
        .map((t) => ({ name: t.name, slug: t.slug, privacy: t.privacy })),
      repos: repos
        .filter((r) => r.name.toLowerCase().includes(q))
        .slice(0, 5)
        .map((r) => ({ name: r.name, visibility: r.visibility })),
    });
  } catch (err: unknown) {
    return apiError(err, "Search failed");
  }
}
