import { isGitHubOrgAdmin } from "./roles";
import type { PanelRole } from "./roles";

export class SafetyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SafetyError";
  }
}

export function assertNotPromotingToOwner(role: string) {
  if (role === "admin") {
    throw new SafetyError(
      "Cannot promote members to organization owner through this panel."
    );
  }
}

/**
 * Check if the target user is a GitHub org admin (owner).
 * Uses the GitHub API — cannot be spoofed via env vars.
 */
export async function assertNotRemovingOwner(username: string) {
  const isOwner = await isGitHubOrgAdmin(username);
  if (isOwner) {
    throw new SafetyError("Cannot remove a GitHub organization owner.");
  }
}

/**
 * Validate repo permission based on the user's panel role.
 * - Owners can set any permission including "admin"
 * - Admins can set pull/triage/push/maintain but NOT admin
 */
export function assertRepoPermissionAllowed(
  permission: string,
  userRole: PanelRole = "admin"
): "pull" | "push" | "maintain" | "triage" | "admin" {
  const allPermissions = ["pull", "push", "maintain", "triage", "admin"];
  const adminAllowed = ["pull", "push", "maintain", "triage"];

  if (!allPermissions.includes(permission)) {
    throw new SafetyError(
      `Permission must be one of: ${allPermissions.join(", ")}`
    );
  }

  if (userRole !== "owner" && permission === "admin") {
    throw new SafetyError(
      "Only owners can grant admin permission. Use maintain or lower."
    );
  }

  if (userRole === "owner") {
    return permission as "pull" | "push" | "maintain" | "triage" | "admin";
  }

  if (!adminAllowed.includes(permission)) {
    throw new SafetyError(
      `Permission must be one of: ${adminAllowed.join(", ")}`
    );
  }

  return permission as "pull" | "push" | "maintain" | "triage";
}
