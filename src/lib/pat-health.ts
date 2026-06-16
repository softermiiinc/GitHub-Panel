import { Octokit } from "@octokit/rest";

export interface PatHealthStatus {
  valid: boolean;
  daysUntilExpiry: number | null; // null = no expiry set
  expiresAt: string | null;
  warningLevel: "ok" | "warning" | "critical" | "expired" | "unknown";
  scopes: string[];
}

/**
 * Check the health of the configured GitHub PAT.
 * Uses the PAT to call the GitHub API and check:
 * - Is it still valid?
 * - What scopes does it have?
 * - When does it expire? (from response headers)
 *
 * PAT expiry is configured when creating the token on GitHub.
 * We read it from the `github-authentication-token-expiration` response header.
 *
 * Optionally, PAT_CREATED_AT env var can be set (ISO date) to calculate age
 * with PAT_MAX_AGE_DAYS (default 90) for rotation reminders.
 */
export async function checkPatHealth(): Promise<PatHealthStatus> {
  const pat = process.env.GITHUB_PAT;
  if (!pat) {
    return { valid: false, daysUntilExpiry: null, expiresAt: null, warningLevel: "unknown", scopes: [] };
  }

  try {
    const octokit = new Octokit({ auth: pat });
    const res = await octokit.rest.users.getAuthenticated();

    const scopes = (res.headers["x-oauth-scopes"] || "").split(",").map((s: string) => s.trim()).filter(Boolean);

    // Check token expiration from GitHub header
    const expirationHeader = res.headers["github-authentication-token-expiration"];
    let expiresAt: string | null = null;
    let daysUntilExpiry: number | null = null;

    if (expirationHeader) {
      expiresAt = expirationHeader as string;
      const expiryDate = new Date(expiresAt);
      const now = new Date();
      daysUntilExpiry = Math.floor((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    }

    // Fallback: check PAT_CREATED_AT env var for age-based rotation
    if (daysUntilExpiry === null && process.env.PAT_CREATED_AT) {
      const createdAt = new Date(process.env.PAT_CREATED_AT);
      const maxAgeDays = parseInt(process.env.PAT_MAX_AGE_DAYS || "90", 10);
      const ageMs = Date.now() - createdAt.getTime();
      const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
      daysUntilExpiry = maxAgeDays - ageDays;
      expiresAt = new Date(createdAt.getTime() + maxAgeDays * 24 * 60 * 60 * 1000).toISOString();
    }

    let warningLevel: PatHealthStatus["warningLevel"] = "ok";
    if (daysUntilExpiry !== null) {
      if (daysUntilExpiry <= 0) warningLevel = "expired";
      else if (daysUntilExpiry <= 7) warningLevel = "critical";
      else if (daysUntilExpiry <= 14) warningLevel = "warning";
    }

    return { valid: true, daysUntilExpiry, expiresAt, warningLevel, scopes };
  } catch {
    return { valid: false, daysUntilExpiry: null, expiresAt: null, warningLevel: "expired", scopes: [] };
  }
}
