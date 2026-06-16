export const ACTION_LABELS: Record<string, string> = {
  invite_member: "Invite Member",
  remove_member: "Remove Member",
  create_team: "Create Team",
  delete_team: "Delete Team",
  update_team: "Update Team",
  add_to_team: "Add to Team",
  remove_from_team: "Remove from Team",
  set_repo_access: "Set Repo Access",
  update_repo: "Update Repo",
  archive_repo: "Archive Repo",
  unarchive_repo: "Unarchive Repo",
  cancel_invitation: "Cancel Invitation",
  approval_requested: "Approval Requested",
  approval_approved: "Approval Approved",
  approval_rejected: "Approval Rejected",
};

export function getActionLabel(action: string): string {
  return ACTION_LABELS[action] || action;
}

export const PERMISSION_LABELS: Record<string, string> = {
  pull: "Read",
  triage: "Triage",
  push: "Write",
  maintain: "Maintain",
  admin: "Admin",
};

export function getPermissionDisplayLabel(perm: string): string {
  return PERMISSION_LABELS[perm] || perm;
}

/**
 * Parse a target string and return link info.
 * Targets can be: "username", "team-slug", "team-slug/username", "repo/username", etc.
 */
export function parseTarget(action: string, target: string): { label: string; href?: string }[] {
  // team/member or team/repo patterns
  if (target.includes("/")) {
    const [first, second] = target.split("/", 2);

    if (action === "add_to_team" || action === "remove_from_team") {
      return [
        { label: first, href: `/teams/${first}` },
        { label: " / " },
        { label: second, href: `/members/${second}` },
      ];
    }

    if (action === "set_repo_access") {
      // Could be team/repo or repo/username
      // If second part looks like a repo name (has dots, dashes), link to repo
      return [
        { label: first, href: `/teams/${first}` },
        { label: " / " },
        { label: second, href: `/repos/${second}` },
      ];
    }

    return [{ label: target }];
  }

  // Single targets
  if (action === "invite_member" || action === "remove_member") {
    return [{ label: target, href: `/members/${target}` }];
  }

  if (action === "create_team" || action === "delete_team" || action === "update_team") {
    return [{ label: target, href: `/teams/${target}` }];
  }

  if (action === "update_repo" || action === "archive_repo" || action === "unarchive_repo") {
    return [{ label: target, href: `/repos/${target}` }];
  }

  return [{ label: target }];
}
