"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { ExternalLink } from "lucide-react";
import { getPermissionDisplayLabel } from "@/lib/action-labels";
import { useRole } from "@/components/RoleContext";
import { useToast } from "@/components/Toast";
import { ConfirmDialog } from "@/components/ConfirmDialog";

interface MemberInfo {
  login: string;
  avatar_url: string;
  role_name?: string;
}

interface Team {
  slug: string;
  name: string;
  privacy: string;
}

interface RepoAccess {
  repo: string;
  permission: string;
  source: "direct" | "team";
  teamSlug?: string;
  teamName?: string;
}

export default function MemberDetailPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = use(params);
  const { isAdmin } = useRole();
  const { toast } = useToast();
  const [member, setMember] = useState<MemberInfo | null>(null);
  const [offboarding, setOffboarding] = useState(false);
  const [teams, setTeams] = useState<Team[]>([]);
  interface Activity {
    totalEvents: number;
    pushEvents: number;
    prEvents: number;
    issueEvents: number;
    reviewEvents: number;
    lastActiveAt: string | null;
    repoActivity: { repo: string; events: number }[];
    recentEvents: { type: string; repo: string; date: string }[];
  }
  const [activity, setActivity] = useState<Activity | null>(null);
  const [repoAccess, setRepoAccess] = useState<RepoAccess[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const [membersRes, teamsRes, reposRes, activityRes] = await Promise.all([
          fetch("/api/members"),
          fetch(`/api/members/${username}/teams`),
          fetch(`/api/members/${username}/repos`),
          fetch(`/api/members/${username}/activity`),
        ]);

        if (membersRes.ok) {
          const members = await membersRes.json();
          const found = members.find(
            (m: MemberInfo) => m.login.toLowerCase() === username.toLowerCase()
          );
          setMember(found || null);
        }

        if (teamsRes.ok) setTeams(await teamsRes.json());
        if (reposRes.ok) setRepoAccess(await reposRes.json());
        if (activityRes.ok) setActivity(await activityRes.json());
      } catch {
        setError("Failed to load member details");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [username]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Breadcrumb items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Members", href: "/members" },
          { label: username },
        ]} />
        <div className="flex items-center gap-4 animate-pulse">
          <div className="h-16 w-16 rounded-full bg-warm-200 dark:bg-sapphire-700" />
          <div className="space-y-2">
            <div className="h-5 w-32 rounded bg-warm-200 dark:bg-sapphire-700" />
            <div className="h-4 w-16 rounded bg-warm-200 dark:bg-sapphire-700" />
          </div>
        </div>
        <div className="space-y-3">
          <div className="h-5 w-20 rounded bg-warm-200 dark:bg-sapphire-700" />
          <div className="h-24 rounded-md bg-warm-200 dark:bg-sapphire-700" />
        </div>
        <div className="space-y-3">
          <div className="h-5 w-36 rounded bg-warm-200 dark:bg-sapphire-700" />
          <div className="h-32 rounded-md bg-warm-200 dark:bg-sapphire-700" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Breadcrumb items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Members", href: "/members" },
          { label: username },
        ]} />
        <a
          href={`https://github.com/${username}`}
          target="_blank"
          rel="noopener noreferrer"
          className="text-warm-400 hover:text-warm-600 dark:hover:text-warm-300"
        >
          <ExternalLink className="h-4 w-4" />
        </a>
        {isAdmin && member?.role_name !== "admin" && (
          <div className="ml-auto">
            <ConfirmDialog
              title={`Offboard ${username}?`}
              description={`This will remove ${username} from all teams and from the organization. This cannot be undone.`}
              onConfirm={async () => {
                setOffboarding(true);
                try {
                  const res = await fetch("/api/offboard", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ username, removeFromOrg: true }),
                  });
                  const data = await res.json();
                  if (res.ok) {
                    toast("success", `Offboarded ${username}: ${data.success} steps completed`);
                  } else {
                    toast("error", data.error || "Offboarding failed");
                  }
                } catch { toast("error", "Offboarding failed"); }
                finally { setOffboarding(false); }
              }}
              destructive
              triggerLabel={offboarding ? "Offboarding..." : "Offboard User"}
              loading={offboarding}
            />
          </div>
        )}
      </div>

      {error && <p className="text-sm text-danger-600">{error}</p>}

      {member && (
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            <AvatarImage src={member.avatar_url} alt={member.login} />
            <AvatarFallback>{member.login.slice(0, 2).toUpperCase()}</AvatarFallback>
          </Avatar>
          <div>
            <p className="text-lg font-semibold break-all">{member.login}</p>
            <Badge variant={member.role_name === "admin" ? "default" : "secondary"}>
              {member.role_name === "admin" ? "owner" : "member"}
            </Badge>
          </div>
        </div>
      )}

      {/* GitHub Activity */}
      {activity && activity.totalEvents > 0 && (
        <div>
          <h3 className="mb-4 text-lg font-semibold">GitHub Activity</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {/* Stats */}
            <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-warm-400 uppercase tracking-wider">Commits</p>
                  <p className="text-2xl font-bold">{activity.pushEvents}</p>
                </div>
                <div>
                  <p className="text-xs text-warm-400 uppercase tracking-wider">Pull Requests</p>
                  <p className="text-2xl font-bold">{activity.prEvents}</p>
                </div>
                <div>
                  <p className="text-xs text-warm-400 uppercase tracking-wider">Issues</p>
                  <p className="text-2xl font-bold">{activity.issueEvents}</p>
                </div>
                <div>
                  <p className="text-xs text-warm-400 uppercase tracking-wider">Reviews</p>
                  <p className="text-2xl font-bold">{activity.reviewEvents}</p>
                </div>
              </div>
              {activity.lastActiveAt && (
                <p className="text-xs text-warm-400">
                  Last active: {new Date(activity.lastActiveAt).toLocaleDateString()}
                </p>
              )}
            </div>

            {/* Most Active Repos */}
            {activity.repoActivity.length > 0 && (
              <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4">
                <p className="text-xs font-medium text-warm-400 uppercase tracking-wider mb-3">Most Active Repos</p>
                <div className="space-y-2">
                  {activity.repoActivity.map((r) => (
                    <div key={r.repo} className="flex items-center justify-between text-sm">
                      <Link href={`/repos/${r.repo}`} className="text-link hover:text-link-hover hover:underline truncate">
                        {r.repo}
                      </Link>
                      <Badge variant="secondary" className="text-xs shrink-0 ml-2">{r.events}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Recent Events */}
          {activity.recentEvents.length > 0 && (
            <div className="mt-4 rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                    <th className="px-4 py-2 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Event</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Repo</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {activity.recentEvents.map((e, i) => (
                    <tr key={i} className="border-b border-warm-50 dark:border-sapphire-800/50 last:border-0">
                      <td className="px-4 py-2">
                        <Badge variant="outline" className="text-2xs">{e.type.replace("Event", "")}</Badge>
                      </td>
                      <td className="px-4 py-2">
                        <Link href={`/repos/${e.repo}`} className="text-link hover:text-link-hover hover:underline text-xs">{e.repo}</Link>
                      </td>
                      <td className="px-4 py-2 text-xs text-warm-400">{new Date(e.date).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Teams */}
      <div>
        <h3 className="mb-4 text-lg font-semibold">Teams</h3>
        {teams.length === 0 ? (
          <p className="text-warm-500 dark:text-sapphire-200">Not a member of any team.</p>
        ) : (
          <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Team</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Privacy</th>
                </tr>
              </thead>
              <tbody>
                {teams.map((team) => (
                  <tr key={team.slug} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                    <td className="px-4 py-3">
                      <Link href={`/teams/${team.slug}`} className="font-medium text-link hover:text-link-hover hover:underline">
                        {team.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={team.privacy === "secret" ? "default" : "secondary"}>
                        {team.privacy}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Repository Access */}
      <div>
        <h3 className="mb-4 text-lg font-semibold">Repository Access</h3>
        {repoAccess.length === 0 ? (
          <p className="text-warm-500 dark:text-sapphire-200">No repository access.</p>
        ) : (
          <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Repository</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Permission</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Source</th>
                </tr>
              </thead>
              <tbody>
                {repoAccess.map((access) => (
                  <tr key={access.repo} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                    <td className="px-4 py-3">
                      <Link href={`/repos/${access.repo}`} className="font-medium text-link hover:text-link-hover hover:underline">
                        {access.repo}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline">{getPermissionDisplayLabel(access.permission)}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {access.source === "team" && access.teamSlug ? (
                        <span className="flex items-center gap-1.5">
                          <Badge variant="secondary">team</Badge>
                          <Link
                            href={`/teams/${access.teamSlug}`}
                            className="text-link hover:text-link-hover hover:underline text-xs"
                          >
                            {access.teamName}
                          </Link>
                        </span>
                      ) : (
                        <Badge variant="default">direct</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
