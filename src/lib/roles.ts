import { Octokit } from "@octokit/rest";
import { prisma } from "./db";

export type PanelRole = "owner" | "admin" | "viewer";

const ROLE_HIERARCHY: Record<PanelRole, number> = {
  viewer: 0,
  admin: 1,
  owner: 2,
};

// ── GitHub org role cache (1 min TTL) ────────
const orgRoleCache = new Map<string, { role: string; expiresAt: number }>();
const CACHE_TTL_MS = 60 * 1000;

async function getGitHubOrgRole(username: string): Promise<string> {
  const key = username.toLowerCase();
  const cached = orgRoleCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.role;
  }

  try {
    if (!process.env.GITHUB_PAT || !process.env.GITHUB_ORG) {
      return "member";
    }
    const octokit = new Octokit({ auth: process.env.GITHUB_PAT });
    const { data } = await octokit.rest.orgs.getMembershipForUser({
      org: process.env.GITHUB_ORG,
      username,
    });
    const role = data.role; // "admin" or "member"
    orgRoleCache.set(key, { role, expiresAt: Date.now() + CACHE_TTL_MS });
    return role;
  } catch {
    orgRoleCache.set(key, { role: "member", expiresAt: Date.now() + CACHE_TTL_MS });
    return "member";
  }
}

export function cacheOrgRole(username: string, role: string) {
  orgRoleCache.set(username.toLowerCase(), { role, expiresAt: Date.now() + CACHE_TTL_MS });
}

// ── Role resolution ──────────────────────────
export async function getUserRole(githubUsername: string): Promise<PanelRole> {
  // Check GitHub org role — org admins are always "owner"
  const ghRole = await getGitHubOrgRole(githubUsername);
  if (ghRole === "admin") {
    return "owner";
  }

  // Check PanelUser.role from database
  const panelUser = await prisma.panelUser.findUnique({
    where: { githubUsername: githubUsername.toLowerCase() },
    select: { role: true },
  });

  if (panelUser?.role === "viewer") {
    return "viewer";
  }

  return "admin"; // default for non-owner org members
}

// ── Role checking helpers ────────────────────
export function meetsMinRole(userRole: PanelRole, minRole: PanelRole): boolean {
  return ROLE_HIERARCHY[userRole] >= ROLE_HIERARCHY[minRole];
}

export async function isGitHubOrgAdmin(username: string): Promise<boolean> {
  const ghRole = await getGitHubOrgRole(username);
  return ghRole === "admin";
}
