import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { prisma } from "@/lib/db";
import { listMembers, listTeams, listTeamMembers, listRepos, listTeamRepos } from "@/lib/github";
import { apiError, safeJson } from "@/lib/api-error";
import { logSensitiveRead } from "@/lib/audit";

// GET /api/snapshots — list all snapshots
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const snapshots = await prisma.orgSnapshot.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, createdBy: true, createdAt: true },
    });
    return NextResponse.json(snapshots);
  } catch (err: unknown) {
    return apiError(err, "Failed to list snapshots");
  }
}

// POST /api/snapshots — create a new snapshot
export async function POST(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { name } = body;

  try {
    const [members, teams, repos] = await Promise.all([
      listMembers(),
      listTeams(),
      listRepos(),
    ]);

    // Get team details
    const teamDetails = await Promise.all(
      teams.map(async (t) => {
        let teamMembers: string[] = [];
        let teamRepos: { name: string; permission: string }[] = [];
        try {
          const ms = await listTeamMembers(t.slug);
          teamMembers = ms.map((m) => m.login);
        } catch { /* skip */ }
        try {
          const rs = await listTeamRepos(t.slug);
          teamRepos = rs.map((r) => ({ name: r.name, permission: r.role_name || "read" }));
        } catch { /* skip */ }
        return { slug: t.slug, name: t.name, privacy: t.privacy, members: teamMembers, repos: teamRepos };
      })
    );

    const data = {
      members: members.map((m) => ({ login: m.login, role: m.role_name })),
      teams: teamDetails,
      repos: repos.map((r) => ({ name: r.name, visibility: r.visibility, archived: r.archived })),
    };

    const snapshot = await prisma.orgSnapshot.create({
      data: {
        name: name || `Snapshot ${new Date().toLocaleDateString()}`,
        data: JSON.stringify(data),
        createdBy: session.user.githubUsername,
      },
    });

    logSensitiveRead(session.user.id, "create_snapshot", snapshot.id);

    return NextResponse.json({ id: snapshot.id, name: snapshot.name });
  } catch (err: unknown) {
    return apiError(err, "Failed to create snapshot");
  }
}

// DELETE /api/snapshots — delete a snapshot
export async function DELETE(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError2 } = await safeJson(req);
  if (jsonError2) return jsonError2;
  const { snapshotId } = body;

  try {
    await prisma.orgSnapshot.delete({ where: { id: snapshotId } });
    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return apiError(err, "Failed to delete snapshot");
  }
}
