import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { prisma } from "@/lib/db";
import { apiError } from "@/lib/api-error";

interface SnapshotData {
  members: { login: string; role: string }[];
  teams: { slug: string; name: string; members: string[]; repos: { name: string; permission: string }[] }[];
  repos: { name: string; visibility: string; archived: boolean }[];
}

// GET /api/snapshots/compare?a=id1&b=id2 — compare two snapshots
export async function GET(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const aId = req.nextUrl.searchParams.get("a");
  const bId = req.nextUrl.searchParams.get("b");

  if (!aId || !bId) {
    return NextResponse.json({ error: "Both snapshot IDs (a, b) required" }, { status: 400 });
  }

  try {
    const [a, b] = await Promise.all([
      prisma.orgSnapshot.findUnique({ where: { id: aId } }),
      prisma.orgSnapshot.findUnique({ where: { id: bId } }),
    ]);

    if (!a || !b) {
      return NextResponse.json({ error: "Snapshot not found" }, { status: 404 });
    }

    const dataA: SnapshotData = JSON.parse(a.data);
    const dataB: SnapshotData = JSON.parse(b.data);

    // Diff members
    const membersA = new Set(dataA.members.map((m) => m.login));
    const membersB = new Set(dataB.members.map((m) => m.login));
    const membersAdded = dataB.members.filter((m) => !membersA.has(m.login));
    const membersRemoved = dataA.members.filter((m) => !membersB.has(m.login));

    // Diff teams
    const teamsA = new Set(dataA.teams.map((t) => t.slug));
    const teamsB = new Set(dataB.teams.map((t) => t.slug));
    const teamsAdded = dataB.teams.filter((t) => !teamsA.has(t.slug)).map((t) => t.name);
    const teamsRemoved = dataA.teams.filter((t) => !teamsB.has(t.slug)).map((t) => t.name);

    // Diff repos
    const reposA = new Set(dataA.repos.map((r) => r.name));
    const reposB = new Set(dataB.repos.map((r) => r.name));
    const reposAdded = dataB.repos.filter((r) => !reposA.has(r.name)).map((r) => r.name);
    const reposRemoved = dataA.repos.filter((r) => !reposB.has(r.name)).map((r) => r.name);

    // Diff team memberships
    const membershipChanges: { team: string; added: string[]; removed: string[] }[] = [];
    const teamMapA = new Map(dataA.teams.map((t) => [t.slug, t]));
    const teamMapB = new Map(dataB.teams.map((t) => [t.slug, t]));

    for (const [slug, teamB] of teamMapB) {
      const teamA = teamMapA.get(slug);
      if (!teamA) continue;
      const setA = new Set(teamA.members);
      const setB = new Set(teamB.members);
      const added = teamB.members.filter((m) => !setA.has(m));
      const removed = teamA.members.filter((m) => !setB.has(m));
      if (added.length > 0 || removed.length > 0) {
        membershipChanges.push({ team: teamB.name, added, removed });
      }
    }

    return NextResponse.json({
      snapshotA: { id: a.id, name: a.name, date: a.createdAt },
      snapshotB: { id: b.id, name: b.name, date: b.createdAt },
      diff: {
        members: { added: membersAdded, removed: membersRemoved },
        teams: { added: teamsAdded, removed: teamsRemoved },
        repos: { added: reposAdded, removed: reposRemoved },
        membershipChanges,
      },
    });
  } catch (err: unknown) {
    return apiError(err, "Failed to compare snapshots");
  }
}
