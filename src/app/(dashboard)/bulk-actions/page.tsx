"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { useRole } from "@/components/RoleContext";
import { useToast } from "@/components/Toast";

interface Team { slug: string; name: string }
interface Repo { name: string }
interface Member { login: string; role_name?: string }

export default function BulkActionsPage() {
  const { isAdmin, isOwner } = useRole();
  const { toast } = useToast();
  const [teams, setTeams] = useState<Team[]>([]);
  const [repos, setRepos] = useState<Repo[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      const [t, r, m] = await Promise.all([
        fetch("/api/teams").then((res) => res.ok ? res.json() : []),
        fetch("/api/repos").then((res) => res.ok ? res.json() : []),
        fetch("/api/members").then((res) => res.ok ? res.json() : []),
      ]);
      setTeams(t); setRepos(r); setMembers(m);
      setLoading(false);
    }
    fetchData();
  }, []);

  // Shared state
  const [running, setRunning] = useState(false);

  // 1. Add team to repos
  const [selectedTeam1, setSelectedTeam1] = useState("");
  const [selectedRepos1, setSelectedRepos1] = useState<Set<string>>(new Set());
  const [permission1, setPermission1] = useState("push");
  const [repoSearch1, setRepoSearch1] = useState("");

  // 2. Add user to teams
  const [selectedUser2, setSelectedUser2] = useState("");
  const [selectedTeams2, setSelectedTeams2] = useState<Set<string>>(new Set());
  const [role2, setRole2] = useState("member");

  // 3. Remove members
  const [selectedMembers3, setSelectedMembers3] = useState<Set<string>>(new Set());
  const [memberSearch3, setMemberSearch3] = useState("");

  // 4. Change permissions
  const [selectedTeam4, setSelectedTeam4] = useState("");
  const [selectedRepos4, setSelectedRepos4] = useState<Set<string>>(new Set());
  const [permission4, setPermission4] = useState("push");
  const [repoSearch4, setRepoSearch4] = useState("");

  async function executeBulk(action: string, params: Record<string, unknown>) {
    setRunning(true);
    try {
      const res = await fetch("/api/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...params }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast("error", data.error || "Bulk action failed");
        return;
      }
      toast("success", `Done: ${data.success} of ${data.total} succeeded${data.failed > 0 ? `, ${data.failed} failed` : ""}`);
    } catch {
      toast("error", "Bulk action failed");
    } finally {
      setRunning(false);
    }
  }

  function toggleSet(set: Set<string>, item: string): Set<string> {
    const next = new Set(set);
    if (next.has(item)) next.delete(item); else next.add(item);
    return next;
  }

  function selectAll(set: Set<string>, items: string[]): Set<string> {
    return set.size === items.length ? new Set() : new Set(items);
  }

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader title="Bulk Actions" description="Perform actions across multiple items at once" />
        <p className="text-warm-500 dark:text-sapphire-200">You need admin access to use bulk actions.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Bulk Actions" description="Perform actions across multiple items at once" />
        <div className="space-y-4">
          <div className="h-48 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
          <div className="h-48 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
        </div>
      </div>
    );
  }

  const filteredRepos1 = repos.filter((r) => r.name.toLowerCase().includes(repoSearch1.toLowerCase()));
  const filteredRepos4 = repos.filter((r) => r.name.toLowerCase().includes(repoSearch4.toLowerCase()));
  const filteredMembers3 = members
    .filter((m) => m.role_name !== "admin")
    .filter((m) => m.login.toLowerCase().includes(memberSearch3.toLowerCase()));

  return (
    <div className="space-y-8">
      <PageHeader title="Bulk Actions" description="Perform actions across multiple items at once" />

      {/* 1. Add team to repos */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Team to Repos</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3 flex-wrap">
            <select value={selectedTeam1} onChange={(e) => setSelectedTeam1(e.target.value)} className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20">
              <option value="">Select team...</option>
              {teams.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </select>
            <select value={permission1} onChange={(e) => setPermission1(e.target.value)} className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20">
              <option value="pull">Read</option>
              <option value="triage">Triage</option>
              <option value="push">Write</option>
              <option value="maintain">Maintain</option>
              {isOwner && <option value="admin">Admin</option>}
            </select>
          </div>
          <Input placeholder="Search repos..." value={repoSearch1} onChange={(e) => setRepoSearch1(e.target.value)} className="max-w-sm" />
          <div className="max-h-48 overflow-y-auto rounded-lg border border-warm-200/60 dark:border-sapphire-800/60 divide-y divide-warm-50 dark:divide-sapphire-800/50">
            <label className="flex items-center gap-3 px-3 py-2 hover:bg-warm-50/50 dark:hover:bg-sapphire-800/30 cursor-pointer text-xs font-medium text-warm-400">
              <input type="checkbox" checked={selectedRepos1.size === filteredRepos1.length && filteredRepos1.length > 0} onChange={() => setSelectedRepos1(selectAll(selectedRepos1, filteredRepos1.map((r) => r.name)))} />
              Select all ({filteredRepos1.length})
            </label>
            {filteredRepos1.map((r) => (
              <label key={r.name} className="flex items-center gap-3 px-3 py-2 hover:bg-warm-50/50 dark:hover:bg-sapphire-800/30 cursor-pointer text-sm">
                <input type="checkbox" checked={selectedRepos1.has(r.name)} onChange={() => setSelectedRepos1(toggleSet(selectedRepos1, r.name))} />
                {r.name}
              </label>
            ))}
          </div>
          <Button
            disabled={running || !selectedTeam1 || selectedRepos1.size === 0}
            onClick={() => executeBulk("add_team_to_repos", { teamSlug: selectedTeam1, repos: Array.from(selectedRepos1), permission: permission1 })}
          >
            {running ? "Processing..." : `Add to ${selectedRepos1.size} repo${selectedRepos1.size !== 1 ? "s" : ""}`}
          </Button>
        </CardContent>
      </Card>

      {/* 2. Add user to teams */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add User to Teams</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3 flex-wrap">
            <Input placeholder="GitHub username" value={selectedUser2} onChange={(e) => setSelectedUser2(e.target.value)} className="max-w-xs" />
            <select value={role2} onChange={(e) => setRole2(e.target.value)} className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20">
              <option value="member">Member</option>
              <option value="maintainer">Maintainer</option>
            </select>
          </div>
          <div className="max-h-48 overflow-y-auto rounded-lg border border-warm-200/60 dark:border-sapphire-800/60 divide-y divide-warm-50 dark:divide-sapphire-800/50">
            <label className="flex items-center gap-3 px-3 py-2 hover:bg-warm-50/50 dark:hover:bg-sapphire-800/30 cursor-pointer text-xs font-medium text-warm-400">
              <input type="checkbox" checked={selectedTeams2.size === teams.length && teams.length > 0} onChange={() => setSelectedTeams2(selectAll(selectedTeams2, teams.map((t) => t.slug)))} />
              Select all ({teams.length})
            </label>
            {teams.map((t) => (
              <label key={t.slug} className="flex items-center gap-3 px-3 py-2 hover:bg-warm-50/50 dark:hover:bg-sapphire-800/30 cursor-pointer text-sm">
                <input type="checkbox" checked={selectedTeams2.has(t.slug)} onChange={() => setSelectedTeams2(toggleSet(selectedTeams2, t.slug))} />
                {t.name}
              </label>
            ))}
          </div>
          <Button
            disabled={running || !selectedUser2.trim() || selectedTeams2.size === 0}
            onClick={() => executeBulk("add_user_to_teams", { username: selectedUser2.trim(), teams: Array.from(selectedTeams2), role: role2 })}
          >
            {running ? "Processing..." : `Add to ${selectedTeams2.size} team${selectedTeams2.size !== 1 ? "s" : ""}`}
          </Button>
        </CardContent>
      </Card>

      {/* 3. Bulk remove members */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Remove Members</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input placeholder="Search members..." value={memberSearch3} onChange={(e) => setMemberSearch3(e.target.value)} className="max-w-sm" />
          <div className="max-h-48 overflow-y-auto rounded-lg border border-warm-200/60 dark:border-sapphire-800/60 divide-y divide-warm-50 dark:divide-sapphire-800/50">
            <label className="flex items-center gap-3 px-3 py-2 hover:bg-warm-50/50 dark:hover:bg-sapphire-800/30 cursor-pointer text-xs font-medium text-warm-400">
              <input type="checkbox" checked={selectedMembers3.size === filteredMembers3.length && filteredMembers3.length > 0} onChange={() => setSelectedMembers3(selectAll(selectedMembers3, filteredMembers3.map((m) => m.login)))} />
              Select all non-owners ({filteredMembers3.length})
            </label>
            {filteredMembers3.map((m) => (
              <label key={m.login} className="flex items-center gap-3 px-3 py-2 hover:bg-warm-50/50 dark:hover:bg-sapphire-800/30 cursor-pointer text-sm">
                <input type="checkbox" checked={selectedMembers3.has(m.login)} onChange={() => setSelectedMembers3(toggleSet(selectedMembers3, m.login))} />
                {m.login}
              </label>
            ))}
          </div>
          <Button
            variant="destructive"
            disabled={running || selectedMembers3.size === 0}
            onClick={() => {
              if (!confirm(`Remove ${selectedMembers3.size} member${selectedMembers3.size !== 1 ? "s" : ""} from the organization? This cannot be undone.`)) return;
              executeBulk("remove_members", { usernames: Array.from(selectedMembers3) });
            }}
          >
            {running ? "Processing..." : `Remove ${selectedMembers3.size} member${selectedMembers3.size !== 1 ? "s" : ""}`}
          </Button>
        </CardContent>
      </Card>

      {/* 4. Change team-repo permissions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Change Team Permissions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3 flex-wrap">
            <select value={selectedTeam4} onChange={(e) => setSelectedTeam4(e.target.value)} className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20">
              <option value="">Select team...</option>
              {teams.map((t) => <option key={t.slug} value={t.slug}>{t.name}</option>)}
            </select>
            <Badge variant="outline" className="self-center">→</Badge>
            <select value={permission4} onChange={(e) => setPermission4(e.target.value)} className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20">
              <option value="pull">Read</option>
              <option value="triage">Triage</option>
              <option value="push">Write</option>
              <option value="maintain">Maintain</option>
              {isOwner && <option value="admin">Admin</option>}
            </select>
          </div>
          <Input placeholder="Search repos..." value={repoSearch4} onChange={(e) => setRepoSearch4(e.target.value)} className="max-w-sm" />
          <div className="max-h-48 overflow-y-auto rounded-lg border border-warm-200/60 dark:border-sapphire-800/60 divide-y divide-warm-50 dark:divide-sapphire-800/50">
            <label className="flex items-center gap-3 px-3 py-2 hover:bg-warm-50/50 dark:hover:bg-sapphire-800/30 cursor-pointer text-xs font-medium text-warm-400">
              <input type="checkbox" checked={selectedRepos4.size === filteredRepos4.length && filteredRepos4.length > 0} onChange={() => setSelectedRepos4(selectAll(selectedRepos4, filteredRepos4.map((r) => r.name)))} />
              Select all ({filteredRepos4.length})
            </label>
            {filteredRepos4.map((r) => (
              <label key={r.name} className="flex items-center gap-3 px-3 py-2 hover:bg-warm-50/50 dark:hover:bg-sapphire-800/30 cursor-pointer text-sm">
                <input type="checkbox" checked={selectedRepos4.has(r.name)} onChange={() => setSelectedRepos4(toggleSet(selectedRepos4, r.name))} />
                {r.name}
              </label>
            ))}
          </div>
          <Button
            disabled={running || !selectedTeam4 || selectedRepos4.size === 0}
            onClick={() => executeBulk("change_team_repo_permissions", { teamSlug: selectedTeam4, repos: Array.from(selectedRepos4), permission: permission4 })}
          >
            {running ? "Processing..." : `Change ${selectedRepos4.size} repo${selectedRepos4.size !== 1 ? "s" : ""}`}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
