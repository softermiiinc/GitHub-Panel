import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import {
  addTeamRepo,
  addTeamMember,
  removeMember,

} from "@/lib/github";
import { assertRepoPermissionAllowed } from "@/lib/safety";
import { logAction } from "@/lib/audit";
import { notifyOwner } from "@/lib/notify";
import { apiError, safeJson } from "@/lib/api-error";

// POST /api/bulk — execute bulk actions
export async function POST(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { data: body, error: jsonError } = await safeJson(req);
  if (jsonError) return jsonError;
  const { action, ...params } = body;

  // Limit bulk operation size to prevent resource exhaustion
  const MAX_BULK_ITEMS = 100;
  const arrays = Object.values(params).filter(Array.isArray) as unknown[][];
  for (const arr of arrays) {
    if (arr.length > MAX_BULK_ITEMS) {
      return NextResponse.json(
        { error: `Bulk operations limited to ${MAX_BULK_ITEMS} items` },
        { status: 400 }
      );
    }
  }

  try {
    switch (action) {
      case "add_team_to_repos": {
        // Add a team to multiple repos with a permission
        const { teamSlug, repos, permission } = params as {
          teamSlug: string;
          repos: string[];
          permission: string;
        };
        if (!teamSlug || !repos?.length || !permission) {
          return NextResponse.json({ error: "teamSlug, repos[], and permission required" }, { status: 400 });
        }
        const validPerm = assertRepoPermissionAllowed(permission, session.userRole);
        let success = 0, failed = 0;
        for (const repo of repos) {
          try {
            await addTeamRepo(teamSlug, repo, validPerm);
            success++;
          } catch { failed++; }
        }
        await logAction({
          action: "bulk_add_team_to_repos",
          target: teamSlug,
          details: { permission: validPerm, total: repos.length, success, failed },
          status: "success",
          panelUserId: session.user.id,
        });
        await notifyOwner(
          `${session.user.githubUsername} bulk added team "${teamSlug}" to ${success} repos with ${validPerm}`,
          "bulk_add_team_to_repos",
          teamSlug
        );
        return NextResponse.json({ success, failed, total: repos.length });
      }

      case "add_user_to_teams": {
        // Add a user to multiple teams
        const { username, teams, role } = params as {
          username: string;
          teams: string[];
          role?: string;
        };
        if (!username || !teams?.length) {
          return NextResponse.json({ error: "username and teams[] required" }, { status: 400 });
        }
        const validRole = role === "maintainer" ? "maintainer" : "member";
        let success = 0, failed = 0;
        for (const team of teams) {
          try {
            await addTeamMember(team, username, validRole);
            success++;
          } catch { failed++; }
        }
        await logAction({
          action: "bulk_add_user_to_teams",
          target: username,
          details: { role: validRole, total: teams.length, success, failed },
          status: "success",
          panelUserId: session.user.id,
        });
        await notifyOwner(
          `${session.user.githubUsername} bulk added ${username} to ${success} teams as ${validRole}`,
          "bulk_add_user_to_teams",
          username
        );
        return NextResponse.json({ success, failed, total: teams.length });
      }

      case "remove_members": {
        // Remove multiple members from the org
        const { usernames } = params as { usernames: string[] };
        if (!usernames?.length) {
          return NextResponse.json({ error: "usernames[] required" }, { status: 400 });
        }
        let success = 0, failed = 0;
        const errors: string[] = [];
        for (const username of usernames) {
          try {
            await removeMember(username);
            await logAction({
              action: "remove_member",
              target: username,
              status: "success",
              panelUserId: session.user.id,
            });
            success++;
          } catch (err) {
            failed++;
            errors.push(`${username}: ${err instanceof Error ? err.message : "failed"}`);
          }
        }
        await notifyOwner(
          `${session.user.githubUsername} bulk removed ${success} members`,
          "bulk_remove_members",
          `${success} removed, ${failed} failed`
        );
        return NextResponse.json({ success, failed, total: usernames.length, errors });
      }

      case "change_team_repo_permissions": {
        // Change permission for a team across multiple repos
        const { teamSlug, repos, permission } = params as {
          teamSlug: string;
          repos: string[];
          permission: string;
        };
        if (!teamSlug || !repos?.length || !permission) {
          return NextResponse.json({ error: "teamSlug, repos[], and permission required" }, { status: 400 });
        }
        const validPerm = assertRepoPermissionAllowed(permission, session.userRole);
        let success = 0, failed = 0;
        for (const repo of repos) {
          try {
            await addTeamRepo(teamSlug, repo, validPerm);
            success++;
          } catch { failed++; }
        }
        await logAction({
          action: "bulk_change_permissions",
          target: teamSlug,
          details: { permission: validPerm, total: repos.length, success, failed },
          status: "success",
          panelUserId: session.user.id,
        });
        await notifyOwner(
          `${session.user.githubUsername} bulk changed team "${teamSlug}" permission to ${validPerm} on ${success} repos`,
          "bulk_change_permissions",
          teamSlug
        );
        return NextResponse.json({ success, failed, total: repos.length });
      }

      default:
        return NextResponse.json({ error: "Unknown bulk action" }, { status: 400 });
    }
  } catch (err: unknown) {
    return apiError(err, "Bulk action failed");
  }
}
