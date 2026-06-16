import {
  listMembers,
  listTeams,
  listTeamMembers,
  listRepos,
  listRepoTeams,
  listTeamRepos,
  getUserActivity,
} from "./github";
import { getAuditLogs } from "./audit";

// ── CSV helpers ──────────────────────────────
function escapeCsv(value: string | number | boolean | null | undefined): string {
  let str = String(value ?? "");
  // Prevent formula injection in spreadsheet apps
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  const headerLine = headers.map(escapeCsv).join(",");
  const dataLines = rows.map((row) => row.map(escapeCsv).join(","));
  return [headerLine, ...dataLines].join("\n");
}

// ── Members report ───────────────────────────
export async function exportMembers(format: "csv" | "json", includeActivity = false) {
  const members = await listMembers();

  if (!includeActivity) {
    const data = members.map((m) => ({
      username: m.login,
      role: m.role_name === "admin" ? "owner" : "member",
    }));

    if (format === "json") return JSON.stringify({ exported_at: new Date().toISOString(), members: data }, null, 2);
    return toCsv(["Username", "Role"], data.map((m) => [m.username, m.role]));
  }

  // With activity — slower, fetches GitHub data per member
  const data = [];
  for (let i = 0; i < members.length; i += 3) {
    const batch = members.slice(i, i + 3);
    const activities = await Promise.all(
      batch.map(async (m) => {
        const activity = await getUserActivity(m.login);
        return {
          username: m.login,
          role: m.role_name === "admin" ? "owner" : "member",
          commits: activity.pushEvents,
          pull_requests: activity.prEvents,
          issues: activity.issueEvents,
          total_events: activity.totalEvents,
          last_active: activity.lastActiveAt || "",
          top_repos: activity.repoActivity.slice(0, 3).map((r) => r.repo).join(";"),
        };
      })
    );
    data.push(...activities);
  }

  if (format === "json") return JSON.stringify({ exported_at: new Date().toISOString(), members: data }, null, 2);

  return toCsv(
    ["Username", "Role", "Commits", "PRs", "Issues", "Total Events", "Last Active", "Top Repos"],
    data.map((m) => [m.username, m.role, m.commits, m.pull_requests, m.issues, m.total_events, m.last_active, m.top_repos])
  );
}

// ── Teams report ─────────────────────────────
export async function exportTeams(format: "csv" | "json") {
  const teams = await listTeams();

  const data = await Promise.all(
    teams.map(async (t) => {
      let memberLogins: string[] = [];
      try {
        const members = await listTeamMembers(t.slug);
        memberLogins = members.map((m) => m.login);
      } catch { /* skip */ }

      let repoNames: string[] = [];
      try {
        const repos = await listTeamRepos(t.slug);
        repoNames = repos.map((r) => r.name);
      } catch { /* skip */ }

      return {
        name: t.name,
        slug: t.slug,
        privacy: t.privacy,
        description: t.description || "",
        members_count: memberLogins.length,
        repos_count: repoNames.length,
        members: memberLogins,
        repos: repoNames,
      };
    })
  );

  if (format === "json") return JSON.stringify({ exported_at: new Date().toISOString(), teams: data }, null, 2);

  return toCsv(
    ["Name", "Slug", "Privacy", "Description", "Members Count", "Repos Count", "Members", "Repos"],
    data.map((t) => [t.name, t.slug, t.privacy, t.description, t.members_count, t.repos_count, t.members.join(";"), t.repos.join(";")])
  );
}

// ── Repos report ─────────────────────────────
export async function exportRepos(format: "csv" | "json") {
  const repos = await listRepos();

  const data = await Promise.all(
    repos.map(async (r) => {
      let repoTeams: { name: string; permission: string }[] = [];
      try {
        const teams = await listRepoTeams(r.name);
        repoTeams = teams.map((t) => ({ name: t.name, permission: t.permission }));
      } catch { /* skip */ }

      return {
        name: r.name,
        visibility: r.visibility,
        archived: r.archived,
        description: r.description || "",
        updated_at: r.updated_at,
        teams: repoTeams,
      };
    })
  );

  if (format === "json") return JSON.stringify({ exported_at: new Date().toISOString(), repos: data }, null, 2);

  return toCsv(
    ["Name", "Visibility", "Archived", "Description", "Last Updated", "Teams"],
    data.map((r) => [r.name, r.visibility, r.archived, r.description, r.updated_at, r.teams.map((t) => `${t.name}(${t.permission})`).join(";")])
  );
}

// ── Access Matrix ────────────────────────────
export async function exportAccessMatrix(format: "csv" | "json") {
  const members = await listMembers();
  const teams = await listTeams();

  // Build team→members and team→repos maps
  const teamMembers = new Map<string, Set<string>>();
  const teamRepoPerms = new Map<string, Map<string, string>>(); // team → (repo → perm)

  for (const team of teams) {
    try {
      const ms = await listTeamMembers(team.slug);
      teamMembers.set(team.slug, new Set(ms.map((m) => m.login.toLowerCase())));
    } catch { teamMembers.set(team.slug, new Set()); }

    try {
      const rs = await listTeamRepos(team.slug);
      const permMap = new Map<string, string>();
      for (const r of rs) {
        permMap.set(r.name, r.role_name || "read");
      }
      teamRepoPerms.set(team.slug, permMap);
    } catch { teamRepoPerms.set(team.slug, new Map()); }
  }

  // Build access matrix
  const matrix: { username: string; repo: string; permission: string; source: string; team: string }[] = [];

  for (const member of members) {
    const user = member.login.toLowerCase();
    for (const team of teams) {
      if (!teamMembers.get(team.slug)?.has(user)) continue;
      const repoPerms = teamRepoPerms.get(team.slug);
      if (!repoPerms) continue;
      for (const [repo, perm] of repoPerms) {
        matrix.push({ username: member.login, repo, permission: perm, source: "team", team: team.name });
      }
    }
  }

  if (format === "json") return JSON.stringify({ exported_at: new Date().toISOString(), access_matrix: matrix }, null, 2);

  return toCsv(
    ["Username", "Repo", "Permission", "Source", "Team"],
    matrix.map((row) => [row.username, row.repo, row.permission, row.source, row.team])
  );
}

// ── Audit Log ────────────────────────────────
export async function exportAudit(format: "csv" | "json", from?: Date, to?: Date) {
  const logs = await getAuditLogs({ limit: 10000, from, to });

  const data = logs.map((l) => ({
    id: l.id,
    timestamp: l.createdAt,
    user: l.panelUser.githubUsername,
    action: l.action,
    target: l.target,
    status: l.status,
    details: l.details,
  }));

  if (format === "json") return JSON.stringify({ exported_at: new Date().toISOString(), audit_logs: data }, null, 2);

  return toCsv(
    ["ID", "Timestamp", "User", "Action", "Target", "Status", "Details"],
    data.map((l) => [l.id, String(l.timestamp), l.user, l.action, l.target, l.status, l.details || ""])
  );
}

// ── Full Org Snapshot ────────────────────────
export async function exportFullSnapshot(format: "csv" | "json") {
  const [membersData, teamsData, reposData, matrixData, auditData] = await Promise.all([
    exportMembers("json"),
    exportTeams("json"),
    exportRepos("json"),
    exportAccessMatrix("json"),
    exportAudit("json"),
  ]);

  if (format === "json") {
    const snapshot = {
      exported_at: new Date().toISOString(),
      type: "full_org_snapshot",
      ...JSON.parse(membersData),
      ...JSON.parse(teamsData),
      ...JSON.parse(reposData),
      ...JSON.parse(matrixData),
      ...JSON.parse(auditData),
    };
    return JSON.stringify(snapshot, null, 2);
  }

  // CSV: return object with multiple files (caller will ZIP)
  const [membersCsv, teamsCsv, reposCsv, matrixCsv, auditCsv] = await Promise.all([
    exportMembers("csv"),
    exportTeams("csv"),
    exportRepos("csv"),
    exportAccessMatrix("csv"),
    exportAudit("csv"),
  ]);

  return JSON.stringify({
    "members.csv": membersCsv,
    "teams.csv": teamsCsv,
    "repos.csv": reposCsv,
    "access-matrix.csv": matrixCsv,
    "audit-log.csv": auditCsv,
  });
}
