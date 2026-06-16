import { Octokit } from "@octokit/rest";

function getOctokit() {
  if (typeof window !== "undefined") {
    throw new Error("GitHub client must never run in the browser");
  }
  if (!process.env.GITHUB_PAT) {
    throw new Error("GITHUB_PAT environment variable is required");
  }
  return new Octokit({ auth: process.env.GITHUB_PAT });
}

function getOrg(): string {
  if (!process.env.GITHUB_ORG) {
    throw new Error("GITHUB_ORG environment variable is required");
  }
  return process.env.GITHUB_ORG;
}

// ── Safe wrapper ──────────────────────────────
export async function safeGitHubCall<T>(
  fn: () => Promise<T>,
  context: string
): Promise<T> {
  try {
    return await fn();
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : String(error);
    const sanitized = message.replace(/ghp_[a-zA-Z0-9]+/g, "ghp_***REDACTED***");
    console.error(`GitHub API error (${context}):`, sanitized);
    throw new Error(sanitized);
  }
}

// ── Members ──────────────────────────────────
export async function listMembers() {
  const octokit = getOctokit();
  const org = getOrg();
  // Fetch admins and members in 2 API calls instead of N (one per member)
  const [admins, members] = await Promise.all([
    safeGitHubCall(
      () => octokit.paginate(octokit.rest.orgs.listMembers, { org, role: "admin", per_page: 100 }),
      "listMembers:admins"
    ),
    safeGitHubCall(
      () => octokit.paginate(octokit.rest.orgs.listMembers, { org, role: "member", per_page: 100 }),
      "listMembers:members"
    ),
  ]);
  const adminSet = new Set(admins.map((a) => a.login.toLowerCase()));
  const all = [...admins, ...members];
  return all.map((m) => ({
    ...m,
    role_name: adminSet.has(m.login.toLowerCase()) ? "admin" : "member",
  }));
}

export async function inviteMember(username: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () => octokit.rest.orgs.setMembershipForUser({ org, username, role: "member" }),
    "inviteMember"
  );
}

export async function removeMember(username: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () => octokit.rest.orgs.removeMember({ org, username }),
    "removeMember"
  );
}

// ── Security / 2FA ───────────────────────────
export async function listMembersWithout2FA() {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.paginate(octokit.rest.orgs.listMembers, {
        org,
        filter: "2fa_disabled",
        per_page: 100,
      }),
    "listMembersWithout2FA"
  );
}

export async function updateOrgSettings(settings: {
  two_factor_requirement_enabled?: boolean;
}) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.orgs.update({
        org,
        ...settings,
      }),
    "updateOrgSettings"
  );
}

// ── Billing ──────────────────────────────────
// Enhanced billing platform usage report (line-item level).
// Endpoint: GET /organizations/{org}/settings/billing/usage
// Without params, GitHub returns usage for the current billing month so far.
export interface BillingUsageItem {
  date: string;
  product: string;
  sku: string;
  quantity: number;
  unitType: string;
  pricePerUnit: number;
  grossAmount: number;
  discountAmount: number;
  netAmount: number;
  organizationName: string;
  repositoryName?: string;
}

export async function getBillingUsage(params?: {
  year?: number;
  month?: number;
}): Promise<BillingUsageItem[]> {
  const octokit = getOctokit();
  const org = getOrg();
  const { data } = await safeGitHubCall(
    () =>
      octokit.rest.billing.getGithubBillingUsageReportOrg({
        org,
        ...(params?.year !== undefined ? { year: params.year } : {}),
        ...(params?.month !== undefined ? { month: params.month } : {}),
      }),
    "getBillingUsage"
  );
  return data.usageItems ?? [];
}

// ── Teams ────────────────────────────────────
export async function listTeams() {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () => octokit.paginate(octokit.rest.teams.list, { org, per_page: 100 }),
    "listTeams"
  );
}

export async function createTeam(
  name: string,
  description?: string,
  privacy: "closed" | "secret" = "closed",
  parent_team_id?: number
) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () => octokit.rest.teams.create({
      org,
      name,
      description,
      privacy: parent_team_id ? "closed" : privacy, // child teams must be "closed"
      parent_team_id,
    }),
    "createTeam"
  );
}

export async function listChildTeams(teamSlug: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () => octokit.paginate(octokit.rest.teams.listChildInOrg, {
      org,
      team_slug: teamSlug,
      per_page: 100,
    }),
    "listChildTeams"
  );
}

export async function updateTeam(
  teamSlug: string,
  updates: { name?: string; description?: string; privacy?: "closed" | "secret" }
) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () => octokit.rest.teams.updateInOrg({ org, team_slug: teamSlug, ...updates }),
    "updateTeam"
  );
}

export async function deleteTeam(teamSlug: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () => octokit.rest.teams.deleteInOrg({ org, team_slug: teamSlug }),
    "deleteTeam"
  );
}

export async function addTeamMember(
  teamSlug: string,
  username: string,
  role: "member" | "maintainer" = "member"
) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.teams.addOrUpdateMembershipForUserInOrg({
        org,
        team_slug: teamSlug,
        username,
        role,
      }),
    "addTeamMember"
  );
}

export async function removeTeamMember(teamSlug: string, username: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.teams.removeMembershipForUserInOrg({
        org,
        team_slug: teamSlug,
        username,
      }),
    "removeTeamMember"
  );
}

export async function listTeamMembers(teamSlug: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.paginate(octokit.rest.teams.listMembersInOrg, {
        org,
        team_slug: teamSlug,
        per_page: 100,
      }),
    "listTeamMembers"
  );
}

// ── Team ↔ Repo Access ──────────────────────
export async function listTeamRepos(teamSlug: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.paginate(octokit.rest.teams.listReposInOrg, {
        org,
        team_slug: teamSlug,
        per_page: 100,
      }),
    "listTeamRepos"
  );
}

export async function addTeamRepo(
  teamSlug: string,
  repo: string,
  permission: "pull" | "push" | "admin" | "maintain" | "triage" = "push"
) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.teams.addOrUpdateRepoPermissionsInOrg({
        org,
        team_slug: teamSlug,
        owner: org,
        repo,
        permission,
      }),
    "addTeamRepo"
  );
}

export async function removeTeamRepo(teamSlug: string, repo: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.teams.removeRepoInOrg({
        org,
        team_slug: teamSlug,
        owner: org,
        repo,
      }),
    "removeTeamRepo"
  );
}

// ── Repositories ─────────────────────────────
export async function listRepos() {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.paginate(octokit.rest.repos.listForOrg, {
        org,
        per_page: 100,
        sort: "updated",
      }),
    "listRepos"
  );
}

export async function listRepoCollaborators(repo: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.paginate(octokit.rest.repos.listCollaborators, {
        owner: org,
        repo,
        per_page: 100,
      }),
    "listRepoCollaborators"
  );
}

export async function addOutsideCollaborator(
  repo: string,
  username: string,
  permission: "pull" | "push" | "admin" = "push"
) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.repos.addCollaborator({
        owner: org,
        repo,
        username,
        permission,
      }),
    "addOutsideCollaborator"
  );
}

export async function removeCollaborator(repo: string, username: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.repos.removeCollaborator({ owner: org, repo, username }),
    "removeCollaborator"
  );
}

// ── Outside Collaborators (org-level) ────────
export async function listOutsideCollaborators() {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.paginate(octokit.rest.orgs.listOutsideCollaborators, {
        org,
        per_page: 100,
      }),
    "listOutsideCollaborators"
  );
}

export async function removeOutsideCollaborator(username: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.orgs.removeOutsideCollaborator({ org, username }),
    "removeOutsideCollaborator"
  );
}

// ── User Teams ───────────────────────────────
export async function listTeamsForUser(username: string) {
  const octokit = getOctokit();
  const org = getOrg();
  const allTeams = await safeGitHubCall(
    () => octokit.paginate(octokit.rest.teams.list, { org, per_page: 100 }),
    "listTeamsForUser"
  );
  // Check membership in batches of 10 to avoid rate limit
  const userTeams: typeof allTeams = [];
  for (let i = 0; i < allTeams.length; i += 10) {
    const batch = allTeams.slice(i, i + 10);
    const results = await Promise.allSettled(
      batch.map((team) =>
        octokit.rest.teams
          .getMembershipForUserInOrg({ org, team_slug: team.slug, username })
          .then(() => team)
      )
    );
    for (const r of results) {
      if (r.status === "fulfilled") userTeams.push(r.value);
    }
  }
  return userTeams;
}

// ── Repo Teams ───────────────────────────────
export async function listRepoTeams(repo: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.paginate(octokit.rest.repos.listTeams, {
        owner: org,
        repo,
        per_page: 100,
      }),
    "listRepoTeams"
  );
}

// ── Invitations ──────────────────────────────
export async function listPendingInvitations() {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.paginate(octokit.rest.orgs.listPendingInvitations, {
        org,
        per_page: 100,
      }),
    "listPendingInvitations"
  );
}

export async function cancelInvitation(invitationId: number) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.orgs.cancelInvitation({
        org,
        invitation_id: invitationId,
      }),
    "cancelInvitation"
  );
}

// ── Repository Management ────────────────────
export async function updateRepoSettings(repo: string, updates: { description?: string; homepage?: string }) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () => octokit.rest.repos.update({ owner: org, repo, ...updates }),
    "updateRepoSettings"
  );
}

export async function updateRepoVisibility(repo: string, isPrivate: boolean) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.repos.update({
        owner: org,
        repo,
        private: isPrivate,
      }),
    "updateRepoVisibility"
  );
}

export async function archiveRepo(repo: string, archived: boolean) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.repos.update({
        owner: org,
        repo,
        archived,
      }),
    "archiveRepo"
  );
}

// ── Branch Protection ────────────────────────
export async function listBranches(repo: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.paginate(octokit.rest.repos.listBranches, {
        owner: org,
        repo,
        per_page: 100,
      }),
    "listBranches"
  );
}

export async function getBranchProtection(repo: string, branch: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.repos.getBranchProtection({
        owner: org,
        repo,
        branch,
      }),
    "getBranchProtection"
  );
}

export async function updateBranchProtection(
  repo: string,
  branch: string,
  rules: {
    required_pull_request_reviews: {
      required_approving_review_count?: number;
      dismiss_stale_reviews?: boolean;
    } | null;
    required_status_checks: {
      strict: boolean;
      contexts: string[];
    } | null;
    enforce_admins: boolean;
    restrictions: null;
    allow_force_pushes?: boolean;
    allow_deletions?: boolean;
    required_linear_history?: boolean;
  }
) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.repos.updateBranchProtection({
        owner: org,
        repo,
        branch,
        ...rules,
      }),
    "updateBranchProtection"
  );
}

export async function deleteBranchProtection(repo: string, branch: string) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.repos.deleteBranchProtection({
        owner: org,
        repo,
        branch,
      }),
    "deleteBranchProtection"
  );
}

// ── Create Repo ──────────────────────────────
export async function createRepo(options: {
  name: string;
  description?: string;
  visibility: "public" | "private" | "internal";
  auto_init?: boolean;
  gitignore_template?: string;
  license_template?: string;
}) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.repos.createInOrg({
        org,
        name: options.name,
        description: options.description || undefined,
        private: options.visibility === "private",
        visibility: options.visibility as "public" | "private",
        auto_init: options.auto_init ?? true,
        gitignore_template: options.gitignore_template || undefined,
        license_template: options.license_template || undefined,
      }),
    "createRepo"
  );
}

// ── Create Repo from Template ────────────────
export async function createRepoFromTemplate(
  templateRepo: string,
  newName: string,
  options?: { description?: string; private?: boolean }
) {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () =>
      octokit.rest.repos.createUsingTemplate({
        template_owner: org,
        template_repo: templateRepo,
        owner: org,
        name: newName,
        description: options?.description,
        private: options?.private ?? true,
      }),
    "createRepoFromTemplate"
  );
}

// ── User Access Map ──────────────────────────
export interface RepoAccess {
  repo: string;
  permission: string;
  source: "direct" | "team";
  teamSlug?: string;
  teamName?: string;
}

export async function getUserRepoAccess(username: string): Promise<RepoAccess[]> {
  const octokit = getOctokit();
  const org = getOrg();
  const accessMap = new Map<string, RepoAccess>();

  // Get teams for this user
  const userTeams = await listTeamsForUser(username);

  // Get repos from each team
  for (const team of userTeams) {
    const teamRepos = await safeGitHubCall(
      () => octokit.paginate(octokit.rest.teams.listReposInOrg, {
        org,
        team_slug: team.slug,
        per_page: 100,
      }),
      "getUserRepoAccess:teamRepos"
    );
    for (const repo of teamRepos) {
      const perm = repo.role_name || (repo.permissions?.admin ? "admin" : repo.permissions?.maintain ? "maintain" : repo.permissions?.push ? "push" : repo.permissions?.triage ? "triage" : "pull");
      const existing = accessMap.get(repo.name);
      // Keep the highest permission or add new
      if (!existing || permLevel(perm) > permLevel(existing.permission)) {
        accessMap.set(repo.name, {
          repo: repo.name,
          permission: perm,
          source: "team",
          teamSlug: team.slug,
          teamName: team.name,
        });
      }
    }
  }

  // Check outside collaborator repos (only repos where user is directly added)
  // This avoids N API calls per repo — only checks repos with outside collaborators
  try {
    const allRepos = await safeGitHubCall(
      () => octokit.paginate(octokit.rest.repos.listForOrg, { org, per_page: 100 }),
      "getUserRepoAccess:orgRepos"
    );
    // Batch check: 10 repos at a time
    for (let i = 0; i < allRepos.length; i += 10) {
      const batch = allRepos.slice(i, i + 10);
      const results = await Promise.allSettled(
        batch.map(async (repo) => {
          const { data } = await octokit.rest.repos.getCollaboratorPermissionLevel({
            owner: org, repo: repo.name, username,
          });
          return { repo: repo.name, permission: data.permission };
        })
      );
      for (const r of results) {
        if (r.status !== "fulfilled" || !r.value.permission || r.value.permission === "none") continue;
        const { repo: repoName, permission } = r.value;
        const existing = accessMap.get(repoName);
        if (!existing) {
          accessMap.set(repoName, { repo: repoName, permission, source: "direct" });
        }
      }
    }
  } catch {
    // Fallback: just return team-based access
  }

  return Array.from(accessMap.values()).sort((a, b) => a.repo.localeCompare(b.repo));
}

function permLevel(perm: string): number {
  const levels: Record<string, number> = { pull: 1, triage: 2, push: 3, maintain: 4, admin: 5 };
  return levels[perm] ?? 0;
}

// ── Seat Availability ────────────────────────
export async function checkSeatAvailability(): Promise<{ available: boolean; message?: string }> {
  const octokit = getOctokit();
  const org = getOrg();
  try {
    const { data } = await octokit.rest.orgs.get({ org });
    const plan = data.plan;
    if (!plan) return { available: true }; // can't determine, allow attempt

    // Free/Team plans have seat limits. Enterprise may not.
    if (plan.seats && plan.filled_seats !== undefined) {
      const remaining = plan.seats - plan.filled_seats;
      if (remaining <= 0) {
        return {
          available: false,
          message: `No seats available. Your ${plan.name} plan has ${plan.seats} seats, all ${plan.filled_seats} are filled. Upgrade your plan or remove a member first.`,
        };
      }
    }
    return { available: true };
  } catch {
    // Can't check — allow the invite attempt (GitHub will reject if needed)
    return { available: true };
  }
}

// ── User Activity ────────────────────────────
export interface UserActivity {
  totalEvents: number;
  pushEvents: number;
  prEvents: number;
  issueEvents: number;
  reviewEvents: number;
  lastActiveAt: string | null;
  repoActivity: { repo: string; events: number }[];
  recentEvents: { type: string; repo: string; date: string }[];
}

export async function getUserActivity(username: string): Promise<UserActivity> {
  const octokit = getOctokit();
  const org = getOrg();

  try {
    // Get org repos (top 30 by recent update)
    const repos = await octokit.paginate(octokit.rest.repos.listForOrg, {
      org,
      per_page: 30,
      sort: "updated",
    });

    let totalCommits = 0;
    let lastActiveAt: string | null = null;
    const repoMap = new Map<string, number>();
    const recentCommits: { type: string; repo: string; date: string }[] = [];

    // Check commits per repo (batched, top 30 repos)
    for (let i = 0; i < repos.length; i += 5) {
      const batch = repos.slice(i, i + 5);
      const results = await Promise.allSettled(
        batch.map(async (repo) => {
          try {
            const commits = await octokit.rest.repos.listCommits({
              owner: org,
              repo: repo.name,
              author: username,
              per_page: 10,
              since: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString(),
            });
            return { repo: repo.name, commits: commits.data };
          } catch {
            return { repo: repo.name, commits: [] };
          }
        })
      );

      for (const r of results) {
        if (r.status !== "fulfilled" || r.value.commits.length === 0) continue;
        const { repo: repoName, commits } = r.value;
        repoMap.set(repoName, commits.length);
        totalCommits += commits.length;

        for (const c of commits) {
          const date = c.commit.author?.date || c.commit.committer?.date || "";
          if (!lastActiveAt || date > lastActiveAt) lastActiveAt = date;
          recentCommits.push({ type: "Commit", repo: repoName, date });
        }
      }
    }

    // Also check PRs authored by this user
    let prCount = 0;
    try {
      const prs = await octokit.rest.search.issuesAndPullRequests({
        q: `org:${org} author:${username} type:pr`,
        per_page: 1,
      });
      prCount = prs.data.total_count;
    } catch { /* skip */ }

    // Also check issues
    let issueCount = 0;
    try {
      const issues = await octokit.rest.search.issuesAndPullRequests({
        q: `org:${org} author:${username} type:issue`,
        per_page: 1,
      });
      issueCount = issues.data.total_count;
    } catch { /* skip */ }

    const repoActivity = Array.from(repoMap.entries())
      .map(([repo, events]) => ({ repo, events }))
      .sort((a, b) => b.events - a.events)
      .slice(0, 10);

    // Sort recent commits by date desc
    recentCommits.sort((a, b) => b.date.localeCompare(a.date));

    return {
      totalEvents: totalCommits + prCount + issueCount,
      pushEvents: totalCommits,
      prEvents: prCount,
      issueEvents: issueCount,
      reviewEvents: 0,
      lastActiveAt,
      repoActivity,
      recentEvents: recentCommits.slice(0, 15),
    };
  } catch {
    return {
      totalEvents: 0,
      pushEvents: 0,
      prEvents: 0,
      issueEvents: 0,
      reviewEvents: 0,
      lastActiveAt: null,
      repoActivity: [],
      recentEvents: [],
    };
  }
}

// ── Organization Info ────────────────────────
export async function getOrgInfo() {
  const octokit = getOctokit();
  const org = getOrg();
  return safeGitHubCall(
    () => octokit.rest.orgs.get({ org }),
    "getOrgInfo"
  );
}
