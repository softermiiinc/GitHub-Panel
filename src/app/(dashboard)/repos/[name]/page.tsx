"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PermissionDiff } from "@/components/PermissionDiff";
import { MemberAutocomplete } from "@/components/MemberAutocomplete";
import { BranchProtectionForm } from "@/components/BranchProtectionForm";
import { ExternalLink } from "lucide-react";
import { useToast } from "@/components/Toast";
import { getPermissionDisplayLabel } from "@/lib/action-labels";
import { useRole } from "@/components/RoleContext";

interface Collaborator {
  login: string;
  avatar_url: string;
  role_name?: string;
  permissions?: Record<string, boolean>;
  site_admin?: boolean;
}

interface OrgMember {
  login: string;
  role_name?: string;
}

interface RepoTeam {
  slug: string;
  name: string;
  permission: string;
}

function BranchProtectionSection({ repoName, isOwner, isAdmin }: { repoName: string; isOwner: boolean; isAdmin: boolean }) {
  const [branches, setBranches] = useState<{ name: string; protected: boolean }[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<string | null>(null);
  const [loadingBranches, setLoadingBranches] = useState(true);

  useEffect(() => {
    async function fetchBranches() {
      try {
        const res = await fetch(`/api/repos/${encodeURIComponent(repoName)}/branches`);
        if (res.ok) {
          const data = await res.json();
          setBranches(data);
          if (data.length > 0) setSelectedBranch(data[0].name);
        }
      } catch { /* silent */ }
      finally { setLoadingBranches(false); }
    }
    fetchBranches();
  }, [repoName]);

  if (loadingBranches) return <div className="text-sm text-warm-500 dark:text-sapphire-200">Loading branches...</div>;
  if (branches.length === 0) return <div className="text-sm text-warm-500 dark:text-sapphire-200">No branches found.</div>;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label className="text-sm font-medium">Branch:</label>
        <select
          value={selectedBranch || ""}
          onChange={(e) => setSelectedBranch(e.target.value)}
          className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
        >
          {branches.map((b) => (
            <option key={b.name} value={b.name}>
              {b.name} {b.protected ? "🔒" : ""}
            </option>
          ))}
        </select>
      </div>
      {selectedBranch && (
        <BranchProtectionForm
          key={selectedBranch}
          repoName={repoName}
          branchName={selectedBranch}
          isOwner={isOwner}
          isAdmin={isAdmin}
        />
      )}
    </div>
  );
}

export default function RepoDetailPage({
  params,
}: {
  params: Promise<{ name: string }>;
}) {
  const { name } = use(params);
  const { isAdmin, isOwner, orgLogin } = useRole();
  const { toast } = useToast();
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [teams, setTeams] = useState<RepoTeam[]>([]);
  const [orgMembers, setOrgMembers] = useState<Set<string>>(new Set());
  const [orgAdmins, setOrgAdmins] = useState<Set<string>>(new Set());
  const [teamMemberMap, setTeamMemberMap] = useState<Map<string, { slug: string; name: string }[]>>(new Map());
  const [repoInfo, setRepoInfo] = useState<{ visibility: string; archived: boolean; description: string; homepage: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editDesc, setEditDesc] = useState("");
  const [editHomepage, setEditHomepage] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Add team state
  const [allTeams, setAllTeams] = useState<{ slug: string; name: string }[]>([]);
  const [newTeamSlug, setNewTeamSlug] = useState("");
  const [newTeamPermission, setNewTeamPermission] = useState("push");
  const [addingTeam, setAddingTeam] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  // Add collaborator state
  const [newUsername, setNewUsername] = useState("");
  const [newPermission, setNewPermission] = useState("push");
  const [adding, setAdding] = useState(false);

  // Permission change confirmation
  const [pendingPermChange, setPendingPermChange] = useState<{
    username: string;
    current: string;
    next: string;
  } | null>(null);
  const [applyingPermChange, setApplyingPermChange] = useState(false);

  useEffect(() => {
    fetchCollaborators();
  }, [name]);

  async function fetchCollaborators() {
    setLoading(true);
    setError(null);
    try {
      const encodedName = encodeURIComponent(name);
      const [collabRes, teamsRes, reposRes, allTeamsRes, membersRes] = await Promise.all([
        fetch(`/api/repos/${encodedName}/collaborators`),
        fetch(`/api/repos/${encodedName}/teams`),
        fetch("/api/repos"),
        fetch("/api/teams"),
        fetch("/api/members"),
      ]);
      if (collabRes.ok) setCollaborators(await collabRes.json());
      let repoTeams: RepoTeam[] = [];
      if (teamsRes.ok) {
        repoTeams = await teamsRes.json();
        setTeams(repoTeams);
      }
      if (reposRes.ok) {
        const repos = await reposRes.json();
        const repo = repos.find((r: { name: string }) => r.name === name);
        if (repo) setRepoInfo({ visibility: repo.visibility, archived: repo.archived, description: repo.description || "", homepage: repo.homepage || "" });
      }
      if (allTeamsRes.ok) setAllTeams(await allTeamsRes.json());
      if (membersRes.ok) {
        const members: OrgMember[] = await membersRes.json();
        setOrgMembers(new Set(members.map((m) => m.login.toLowerCase())));
        setOrgAdmins(new Set(
          members.filter((m) => m.role_name === "admin").map((m) => m.login.toLowerCase())
        ));
      }
      // Build team→member map for inheritance display (collect ALL teams per user)
      if (repoTeams.length > 0) {
        const memberMap = new Map<string, { slug: string; name: string }[]>();
        for (const team of repoTeams) {
          try {
            const tmRes = await fetch(`/api/teams/${team.slug}/members`);
            if (tmRes.ok) {
              const tmMembers: { login: string }[] = await tmRes.json();
              for (const m of tmMembers) {
                const key = m.login.toLowerCase();
                const existing = memberMap.get(key) || [];
                existing.push({ slug: team.slug, name: team.name });
                memberMap.set(key, existing);
              }
            }
          } catch { /* skip */ }
        }
        setTeamMemberMap(memberMap);
      }
      if (!collabRes.ok) {
        const data = await collabRes.json().catch(() => ({}));
        setError(data.error || "Failed to load collaborators");
        return;
      }
    } catch {
      setError("Failed to load repo details");
    } finally {
      setLoading(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newUsername.trim()) return;
    setAdding(true);
    setError(null);
    try {
      const res = await fetch(`/api/repos/${encodeURIComponent(name)}/collaborators`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUsername.trim(),
          permission: newPermission,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to add collaborator");
        return;
      }
      setNewUsername("");
      fetchCollaborators();
      toast("success", "Collaborator added");
    } catch {
      setError("Failed to add collaborator");
    } finally {
      setAdding(false);
    }
  }

  async function handleRemove(username: string) {
    setError(null);
    try {
      const res = await fetch(`/api/repos/${encodeURIComponent(name)}/collaborators/${username}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to remove collaborator");
        return;
      }
      setCollaborators((prev) => prev.filter((c) => c.login !== username));
    } catch {
      setError("Failed to remove collaborator");
    }
  }

  async function confirmPermissionChange() {
    if (!pendingPermChange) return;
    setApplyingPermChange(true);
    setError(null);
    setInfo(null);
    try {
      const res = await fetch(`/api/repos/${encodeURIComponent(name)}/collaborators`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: pendingPermChange.username, permission: pendingPermChange.next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || "Failed to update permission"); return; }
      if (data.pending) { setInfo("Permission change sent to approval queue."); }
      else { fetchCollaborators(); toast("success", "Permission updated"); }
    } catch {
      setError("Failed to update permission");
    } finally {
      setApplyingPermChange(false);
      setPendingPermChange(null);
    }
  }

  // Map GitHub role_name to API permission value
  // GitHub API returns role_name: "read"|"write"|"triage"|"maintain"|"admin"
  // But API accepts: "pull"|"push"|"triage"|"maintain"|"admin"
  const ROLE_TO_PERM: Record<string, string> = {
    read: "pull",
    write: "push",
    triage: "triage",
    maintain: "maintain",
    admin: "admin",
  };

  function getPermissionValue(c: Collaborator): string {
    if (c.role_name) return ROLE_TO_PERM[c.role_name] || c.role_name;
    if (c.permissions?.admin) return "admin";
    if (c.permissions?.maintain) return "maintain";
    if (c.permissions?.push) return "push";
    if (c.permissions?.triage) return "triage";
    if (c.permissions?.pull) return "pull";
    return "pull";
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Breadcrumb items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Repos", href: "/repos" },
          { label: name },
        ]} />
        <div className="h-16 rounded-md bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
        <div className="space-y-3">
          <div className="h-5 w-36 rounded bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
          <div className="h-32 rounded-md bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
        </div>
        <div className="space-y-3">
          <div className="h-5 w-28 rounded bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
          <div className="h-40 rounded-md bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Breadcrumb items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Repos", href: "/repos" },
          { label: name },
        ]} />
        <a
          href={`https://github.com/${orgLogin}/${name}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm text-warm-500 dark:text-sapphire-200 hover:text-link-hover"
        >
          <ExternalLink className="h-4 w-4" />
          GitHub
        </a>
      </div>

      {error && <p className="text-sm text-danger-600">{error}</p>}

      {/* Repo Management */}
      {repoInfo && (
        <div className="flex flex-wrap gap-4 rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-warm-500 dark:text-sapphire-200">Visibility:</span>
            <Badge variant={repoInfo.visibility === "private" ? "default" : "secondary"}>
              {repoInfo.visibility}
            </Badge>
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                disabled={updating}
                onClick={async () => {
                  setUpdating(true);
                  setError(null);
                  setInfo(null);
                  try {
                    const newVis = repoInfo.visibility === "private" ? "public" : "private";
                    const res = await fetch(`/api/repos/${encodeURIComponent(name)}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ visibility: newVis }),
                    });
                    const d = await res.json().catch(() => ({}));
                    if (!res.ok) {
                      setError(d.error || "Failed to update visibility");
                    } else if (d.pending) {
                      setInfo("Visibility change sent to approval queue.");
                    } else {
                      setRepoInfo({ ...repoInfo, visibility: newVis });
                    }
                  } catch { setError("Failed to update visibility"); }
                  finally { setUpdating(false); }
                }}
              >
                {repoInfo.visibility === "private" ? "Request Public" : "Make Private"}
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-warm-500 dark:text-sapphire-200">Status:</span>
            <Badge variant={repoInfo.archived ? "warning" : "success"}>
              {repoInfo.archived ? "archived" : "active"}
            </Badge>
            {isAdmin && (
              <Button
                variant="outline"
                size="sm"
                disabled={updating}
                onClick={async () => {
                  setUpdating(true);
                  setError(null);
                  try {
                    const res = await fetch(`/api/repos/${encodeURIComponent(name)}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ archived: !repoInfo.archived }),
                    });
                    if (res.ok) setRepoInfo({ ...repoInfo, archived: !repoInfo.archived });
                    else {
                      const d = await res.json().catch(() => ({}));
                      setError(d.error || "Failed to update archive status");
                    }
                  } catch { setError("Failed to update archive status"); }
                  finally { setUpdating(false); }
                }}
              >
                {repoInfo.archived ? "Unarchive" : "Archive"}
              </Button>
            )}
          </div>
        </div>
      )}

      {info && <p className="text-sm text-info-600">{info}</p>}

      {/* Edit Repo Settings */}
      {isAdmin && repoInfo && (
        <div>
          <button
            onClick={() => {
              if (!showEdit) { setEditDesc(repoInfo.description); setEditHomepage(repoInfo.homepage); }
              setShowEdit(!showEdit);
            }}
            className="text-sm text-link hover:text-link-hover hover:underline"
          >
            {showEdit ? "Cancel editing" : "Edit repository settings"}
          </button>
          {showEdit && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSavingEdit(true);
                setError(null);
                try {
                  const res = await fetch(`/api/repos/${encodeURIComponent(name)}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ description: editDesc, homepage: editHomepage }),
                  });
                  if (!res.ok) {
                    const data = await res.json().catch(() => ({}));
                    setError(data.error || "Failed to update");
                    return;
                  }
                  setRepoInfo({ ...repoInfo, description: editDesc, homepage: editHomepage });
                  setInfo("Repository settings updated");
                  setShowEdit(false);
                } catch { setError("Failed to update"); }
                finally { setSavingEdit(false); }
              }}
              className="mt-3 rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4 space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider mb-1">Description</label>
                <Input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} placeholder="Repository description" />
              </div>
              <div>
                <label className="block text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider mb-1">Homepage URL</label>
                <Input value={editHomepage} onChange={(e) => setEditHomepage(e.target.value)} placeholder="https://example.com" />
              </div>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit ? "Saving..." : "Save Changes"}
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Teams with Access */}
      <div>
        <h3 className="mb-4 text-lg font-semibold">Teams with Access</h3>

        {isAdmin && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newTeamSlug) return;
              setAddingTeam(true);
              setError(null);
              setInfo(null);
              try {
                const res = await fetch(`/api/teams/${newTeamSlug}/repos`, {
                  method: "PUT",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ repo: name, permission: newTeamPermission }),
                });
                const data = await res.json().catch(() => ({}));
                if (!res.ok) { setError(data.error || "Failed to add team"); return; }
                if (data.pending) { setInfo("Add team sent to approval queue."); return; }
                setNewTeamSlug("");
                fetchCollaborators();
              } catch { setError("Failed to add team"); }
              finally { setAddingTeam(false); }
            }}
            className="mb-4 flex gap-2"
          >
            <select
              value={newTeamSlug}
              onChange={(e) => setNewTeamSlug(e.target.value)}
              className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="">Select team...</option>
              {allTeams
                .filter((t) => !teams.some((rt) => rt.slug === t.slug))
                .map((t) => (
                  <option key={t.slug} value={t.slug}>{t.name}</option>
                ))}
            </select>
            <select
              value={newTeamPermission}
              onChange={(e) => setNewTeamPermission(e.target.value)}
              className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="pull">Read</option>
              <option value="triage">Triage</option>
              <option value="push">Write</option>
              <option value="maintain">Maintain</option>
              {isOwner && <option value="admin">Admin</option>}
            </select>
            <Button type="submit" disabled={addingTeam || !newTeamSlug}>
              {addingTeam ? "Adding..." : "Add Team"}
            </Button>
          </form>
        )}

        <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Team</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Permission</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {teams.map((t) => (
                <tr key={t.slug} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                  <td className="px-4 py-3">
                    <Link href={`/teams/${t.slug}`} className="font-medium text-link hover:text-link-hover hover:underline">
                      {t.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{getPermissionDisplayLabel(t.permission)}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isAdmin && (
                      <ConfirmDialog
                        title={`Remove ${t.name}?`}
                        description={`Remove team "${t.name}" access to ${name}?`}
                        onConfirm={async () => {
                          setError(null);
                          setInfo(null);
                          try {
                            const res = await fetch(`/api/teams/${t.slug}/repos/${encodeURIComponent(name)}`, { method: "DELETE" });
                            const data = await res.json().catch(() => ({}));
                            if (!res.ok) { setError(data.error || "Failed to remove team"); return; }
                            if (data.pending) { setInfo("Team removal sent to approval queue."); return; }
                            setTeams((prev) => prev.filter((rt) => rt.slug !== t.slug));
                          } catch { setError("Failed to remove team"); }
                        }}
                        destructive
                        triggerLabel="Remove"
                      />
                    )}
                  </td>
                </tr>
              ))}
              {teams.length === 0 && (
                <tr>
                  <td colSpan={3} className="px-4 py-8 text-center text-warm-400 dark:text-sapphire-300">
                    No teams have access to this repo.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Branch Protection */}
      <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
        <h3 className="mb-4 text-lg font-semibold">Branch Protection</h3>
        <BranchProtectionSection repoName={name} isOwner={isOwner} isAdmin={isAdmin} />
      </div>

      {/* Collaborators */}
      <div>
        <h3 className="mb-4 text-lg font-semibold">Collaborators</h3>

        {isAdmin && (
          <form onSubmit={handleAdd} className="mb-4 flex gap-2">
            <MemberAutocomplete
              value={newUsername}
              onChange={setNewUsername}
              placeholder="Search members..."
              exclude={collaborators.map((c) => c.login)}
              className="max-w-xs"
            />
            <select
              value={newPermission}
              onChange={(e) => setNewPermission(e.target.value)}
              className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
            >
              <option value="pull">Read</option>
              <option value="triage">Triage</option>
              <option value="push">Write</option>
              <option value="maintain">Maintain</option>
              {isOwner && <option value="admin">Admin</option>}
            </select>
            <Button type="submit" disabled={adding || !newUsername.trim()}>
              {adding ? "Adding..." : "Add"}
            </Button>
          </form>
        )}

        <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">User</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Permission</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Source</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody>
              {collaborators.map((c) => {
                const userTeams = teamMemberMap.get(c.login.toLowerCase()) || [];
                const isOrgMember = orgMembers.has(c.login.toLowerCase());
                const isOrgAdmin = orgAdmins.has(c.login.toLowerCase());
                const isTeamOnly = userTeams.length > 0;
                const permValue = getPermissionValue(c);

                return (
                <tr key={c.login} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={c.avatar_url} alt={c.login} />
                        <AvatarFallback>{c.login.slice(0, 2).toUpperCase()}</AvatarFallback>
                      </Avatar>
                      <Link href={`/members/${c.login}`} className="font-medium text-link hover:text-link-hover hover:underline">
                        {c.login}
                      </Link>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {permValue === "admin" && !isOwner ? (
                      <Badge variant="destructive" className="text-xs">Admin</Badge>
                    ) : isTeamOnly || !isAdmin ? (
                      <Badge variant="outline">{getPermissionDisplayLabel(permValue)}</Badge>
                    ) : (
                      <select
                        value={permValue}
                        onChange={(e) => {
                          if (e.target.value !== permValue) {
                            setPendingPermChange({ username: c.login, current: permValue, next: e.target.value });
                          }
                        }}
                        className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                      >
                        <option value="pull">Read</option>
                        <option value="triage">Triage</option>
                        <option value="push">Write</option>
                        <option value="maintain">Maintain</option>
                        {isOwner && <option value="admin">Admin</option>}
                      </select>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1">
                      {userTeams.map((t) => (
                        <span key={t.slug} className="inline-flex items-center gap-1">
                          <Badge variant="secondary" className="text-xs">team</Badge>
                          <Link href={`/teams/${t.slug}`} className="text-link hover:text-link-hover hover:underline text-xs">
                            {t.name}
                          </Link>
                        </span>
                      ))}
                      {isOrgMember && (
                        <Badge variant="default" className="text-xs">org member</Badge>
                      )}
                      {!isOrgMember && (
                        <Badge variant="outline" className="text-xs">outside</Badge>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isTeamOnly ? (
                      <span className="text-xs text-warm-400 dark:text-sapphire-300">Manage via team</span>
                    ) : isOrgAdmin ? (
                      <span className="text-xs text-warm-400 dark:text-sapphire-300">Org admin</span>
                    ) : isAdmin ? (
                      <ConfirmDialog
                        title={`Remove ${c.login}?`}
                        description={`Remove ${c.login} as collaborator from ${name}?`}
                        onConfirm={() => handleRemove(c.login)}
                        destructive
                        triggerLabel="Remove"
                      />
                    ) : null}
                  </td>
                </tr>
                );
              })}
              {collaborators.length === 0 && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-warm-400 dark:text-sapphire-300">
                    No collaborators.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Permission Change Confirmation */}
      {pendingPermChange && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sapphire-950/40 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-950 p-6 shadow-2xl">
            <h3 className="text-lg font-semibold mb-1">Change Permission</h3>
            <p className="text-sm text-warm-500 dark:text-sapphire-200 mb-3">
              Update permission for <span className="font-medium">{pendingPermChange.username}</span>:
            </p>
            <PermissionDiff current={getPermissionDisplayLabel(pendingPermChange.current)} next={getPermissionDisplayLabel(pendingPermChange.next)} />
            <div className="flex gap-2 mt-4">
              <Button onClick={confirmPermissionChange} disabled={applyingPermChange}>
                {applyingPermChange ? "Applying..." : "Confirm"}
              </Button>
              <Button variant="outline" onClick={() => setPendingPermChange(null)}>Cancel</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
