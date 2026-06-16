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
import { ExternalLink } from "lucide-react";
import { useToast } from "@/components/Toast";
import { useRouter } from "next/navigation";
import { useRole } from "@/components/RoleContext";
import { getPermissionDisplayLabel } from "@/lib/action-labels";

interface TeamMember {
  login: string;
  avatar_url: string;
  role_name?: string;
}

interface TeamRepo {
  name: string;
  visibility: string;
  permissions?: Record<string, boolean>;
  role_name?: string;
}

type Tab = "members" | "repos";

export default function TeamDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const { isAdmin, isOwner, orgLogin } = useRole();
  const { toast } = useToast();
  const [tab, setTab] = useState<Tab>("members");
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [repos, setRepos] = useState<TeamRepo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncPermission, setSyncPermission] = useState("admin");
  const [showEdit, setShowEdit] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editPrivacy, setEditPrivacy] = useState<"closed" | "secret">("closed");
  const [saving, setSaving] = useState(false);

  // Add member state
  const [newMember, setNewMember] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"member" | "maintainer">("member");
  const [addingMember, setAddingMember] = useState(false);

  // Add repo state
  const [newRepo, setNewRepo] = useState("");
  const [newRepoPermission, setNewRepoPermission] = useState("push");
  const [addingRepo, setAddingRepo] = useState(false);

  // Permission change confirmation
  const [pendingPermChange, setPendingPermChange] = useState<{
    repoName: string;
    current: string;
    next: string;
  } | null>(null);
  const [applyingPermChange, setApplyingPermChange] = useState(false);

  useEffect(() => {
    fetchData();
  }, [slug]);

  async function fetchData() {
    setLoading(true);
    setError(null);
    try {
      const [membersRes, reposRes] = await Promise.all([
        fetch(`/api/teams/${slug}/members`),
        fetch(`/api/teams/${slug}/repos`),
      ]);
      if (membersRes.ok) setMembers(await membersRes.json());
      if (reposRes.ok) setRepos(await reposRes.json());
    } catch {
      setError("Failed to load team data");
    } finally {
      setLoading(false);
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault();
    if (!newMember.trim()) return;
    setAddingMember(true);
    setError(null);
    try {
      const res = await fetch(`/api/teams/${slug}/members`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: newMember.trim(), role: newMemberRole }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to add member");
        return;
      }
      if (data.pending) {
        setInfo("Add member sent to approval queue.");
        return;
      }
      setNewMember("");
      const membersRes = await fetch(`/api/teams/${slug}/members`);
      if (membersRes.ok) setMembers(await membersRes.json());
      toast("success", "Member added");
    } catch {
      setError("Failed to add member");
    } finally {
      setAddingMember(false);
    }
  }

  async function handleRemoveMember(username: string) {
    setError(null);
    setInfo(null);
    try {
      const res = await fetch(`/api/teams/${slug}/members/${username}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to remove member");
        return;
      }
      if (data.pending) {
        setInfo(`Removal of ${username} sent to approval queue.`);
        return;
      }
      setMembers((prev) => prev.filter((m) => m.login !== username));
      toast("success", "Member removed");
    } catch {
      setError("Failed to remove member");
    }
  }

  async function handleAddRepo(e: React.FormEvent) {
    e.preventDefault();
    if (!newRepo.trim()) return;
    setAddingRepo(true);
    setError(null);
    try {
      const res = await fetch(`/api/teams/${slug}/repos`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: newRepo.trim(), permission: newRepoPermission }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to add repo");
        return;
      }
      if (data.pending) {
        setInfo("Add repo sent to approval queue.");
        return;
      }
      setNewRepo("");
      const reposRes = await fetch(`/api/teams/${slug}/repos`);
      if (reposRes.ok) setRepos(await reposRes.json());
      toast("success", "Repo added");
    } catch {
      setError("Failed to add repo");
    } finally {
      setAddingRepo(false);
    }
  }

  async function handleRemoveRepo(repoName: string) {
    setError(null);
    setInfo(null);
    try {
      const res = await fetch(`/api/teams/${slug}/repos/${repoName}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to remove repo");
        return;
      }
      if (data.pending) {
        setInfo(`Repo removal sent to approval queue.`);
        return;
      }
      setRepos((prev) => prev.filter((r) => r.name !== repoName));
    } catch {
      setError("Failed to remove repo");
    }
  }

  async function confirmPermissionChange() {
    if (!pendingPermChange) return;
    setApplyingPermChange(true);
    setError(null);
    setInfo(null);
    try {
      const res = await fetch(`/api/teams/${slug}/repos`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repo: pendingPermChange.repoName, permission: pendingPermChange.next }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error || "Failed to update permission"); return; }
      if (data.pending) { setInfo("Permission change sent to approval queue."); }
      else {
        const reposRes = await fetch(`/api/teams/${slug}/repos`);
        if (reposRes.ok) setRepos(await reposRes.json());
      }
    } catch {
      setError("Failed to update permission");
    } finally {
      setApplyingPermChange(false);
      setPendingPermChange(null);
    }
  }

  const ROLE_TO_PERM: Record<string, string> = {
    read: "pull", write: "push", triage: "triage", maintain: "maintain", admin: "admin",
  };

  function getPermissionValue(repo: TeamRepo): string {
    if (repo.role_name) return ROLE_TO_PERM[repo.role_name] || repo.role_name;
    if (repo.permissions?.admin) return "admin";
    if (repo.permissions?.maintain) return "maintain";
    if (repo.permissions?.push) return "push";
    if (repo.permissions?.triage) return "triage";
    if (repo.permissions?.pull) return "pull";
    return "pull";
  }

  async function handleDeleteTeam() {
    setDeleting(true);
    setError(null);
    setInfo(null);
    try {
      const res = await fetch(`/api/teams/${slug}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to delete team");
        return;
      }
      if (data.pending) {
        setInfo("Team deletion sent to approval queue.");
        return;
      }
      router.push("/teams");
    } catch {
      setError("Failed to delete team");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <Breadcrumb items={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Teams", href: "/teams" },
          { label: slug },
        ]} />
        <div className="flex gap-4 border-b border-warm-200 dark:border-sapphire-700 pb-2">
          <div className="h-8 w-28 rounded bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
          <div className="h-8 w-32 rounded bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
        </div>
        <div className="h-12 rounded-md bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
        <div className="h-48 rounded-md bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Breadcrumb items={[
            { label: "Dashboard", href: "/dashboard" },
            { label: "Teams", href: "/teams" },
            { label: slug },
          ]} />
          <a
            href={`https://github.com/orgs/${orgLogin}/teams/${slug}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-sm text-warm-500 dark:text-sapphire-200 hover:text-link-hover"
          >
            <ExternalLink className="h-4 w-4" />
            GitHub
          </a>
        </div>
        <div className="flex items-center gap-2">
          {isOwner && (
            <div className="flex items-center gap-2">
              <select
                value={syncPermission}
                onChange={(e) => setSyncPermission(e.target.value)}
                className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="pull">Read</option>
                <option value="triage">Triage</option>
                <option value="push">Write</option>
                <option value="maintain">Maintain</option>
                <option value="admin">Admin</option>
              </select>
              <ConfirmDialog
                title={`Sync "${slug}" to all repos?`}
                description={`This will add team "${slug}" with ${syncPermission.toUpperCase()} permission to every repository in the organization. This is a bulk action.`}
                onConfirm={async () => {
                  setSyncing(true);
                  setError(null);
                  setInfo(null);
                  try {
                    const res = await fetch(`/api/teams/${slug}/sync-repos`, {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ permission: syncPermission }),
                    });
                    const data = await res.json().catch(() => ({}));
                    if (!res.ok) { setError(data.error || "Failed to sync"); return; }
                    setInfo(`Synced to ${data.success} of ${data.total} repos with ${syncPermission} permission${data.failed > 0 ? ` (${data.failed} failed)` : ""}`);
                    const reposRes = await fetch(`/api/teams/${slug}/repos`);
                    if (reposRes.ok) setRepos(await reposRes.json());
                  } catch { setError("Failed to sync"); }
                  finally { setSyncing(false); }
                }}
                triggerLabel={syncing ? "Syncing..." : "Sync All Repos"}
                loading={syncing}
              />
            </div>
          )}
          {isAdmin && (
            <ConfirmDialog
              title={`Delete team "${slug}"?`}
              description="This will permanently delete the team and remove all members. This cannot be undone."
              onConfirm={handleDeleteTeam}
              destructive
              triggerLabel="Delete Team"
              loading={deleting}
            />
          )}
        </div>
      </div>

      {error && <p className="text-sm text-danger-600">{error}</p>}
      {info && <p className="text-sm text-info-600">{info}</p>}

      {/* Edit Team */}
      {isAdmin && (
        <div>
          <button
            onClick={() => {
              if (!showEdit) { setEditName(slug); setEditDesc(""); setEditPrivacy("closed"); }
              setShowEdit(!showEdit);
            }}
            className="text-sm text-link hover:text-link-hover hover:underline"
          >
            {showEdit ? "Cancel editing" : "Edit team settings"}
          </button>
          {showEdit && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setSaving(true);
                setError(null);
                try {
                  const res = await fetch(`/api/teams/${slug}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      name: editName.trim() || undefined,
                      description: editDesc,
                      privacy: editPrivacy,
                    }),
                  });
                  const data = await res.json().catch(() => ({}));
                  if (!res.ok) { setError(data.error || "Failed to update team"); return; }
                  setInfo("Team updated");
                  setShowEdit(false);
                  if (editName.trim() && editName.trim() !== slug) {
                    router.push(`/teams/${editName.trim().toLowerCase().replace(/\s+/g, "-")}`);
                  }
                } catch { setError("Failed to update team"); }
                finally { setSaving(false); }
              }}
              className="mt-3 rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4 space-y-3"
            >
              <div>
                <label className="block text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider mb-1">Name</label>
                <Input value={editName} onChange={(e) => setEditName(e.target.value)} placeholder="Team name" />
              </div>
              <div>
                <label className="block text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider mb-1">Description</label>
                <Input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} placeholder="Optional description" />
              </div>
              <div>
                <label className="block text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider mb-1">Privacy</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 text-sm">
                    <input type="radio" name="privacy" checked={editPrivacy === "closed"} onChange={() => setEditPrivacy("closed")} />
                    Visible
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="radio" name="privacy" checked={editPrivacy === "secret"} onChange={() => setEditPrivacy("secret")} />
                    Secret
                  </label>
                </div>
              </div>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
            </form>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-warm-200 dark:border-sapphire-700">
        <button
          onClick={() => setTab("members")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === "members"
              ? "border-sapphire-800 dark:border-warm-100 text-sapphire-800 dark:text-warm-100"
              : "border-transparent text-warm-500 dark:text-sapphire-200 hover:text-warm-700 dark:hover:text-warm-300"
          }`}
        >
          Members ({members.length})
        </button>
        <button
          onClick={() => setTab("repos")}
          className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
            tab === "repos"
              ? "border-sapphire-800 dark:border-warm-100 text-sapphire-800 dark:text-warm-100"
              : "border-transparent text-warm-500 dark:text-sapphire-200 hover:text-warm-700 dark:hover:text-warm-300"
          }`}
        >
          Repositories ({repos.length})
        </button>
      </div>

      {/* Members Tab */}
      {tab === "members" && (
        <div className="space-y-4">
          {isAdmin && (
            <form onSubmit={handleAddMember} className="flex gap-2">
              <MemberAutocomplete
                value={newMember}
                onChange={setNewMember}
                placeholder="Search members..."
                exclude={members.map((m) => m.login)}
                className="max-w-xs"
              />
              <select
                value={newMemberRole}
                onChange={(e) => setNewMemberRole(e.target.value as "member" | "maintainer")}
                className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="member">Member</option>
                <option value="maintainer">Maintainer</option>
              </select>
              <Button type="submit" disabled={addingMember || !newMember.trim()}>
                {addingMember ? "Adding..." : "Add"}
              </Button>
            </form>
          )}

          <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">User</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Role</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.login} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-8 w-8">
                          <AvatarImage src={m.avatar_url} alt={m.login} />
                          <AvatarFallback>{m.login.slice(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <Link href={`/members/${m.login}`} className="font-medium text-link hover:text-link-hover hover:underline">
                          {m.login}
                        </Link>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={m.role_name === "maintainer" ? "default" : "secondary"}>
                        {m.role_name ?? "member"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isAdmin && (
                        <ConfirmDialog
                          title={`Remove ${m.login}?`}
                          description={`Remove ${m.login} from team "${slug}"?`}
                          onConfirm={() => handleRemoveMember(m.login)}
                          destructive
                          triggerLabel="Remove"
                        />
                      )}
                    </td>
                  </tr>
                ))}
                {members.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-warm-400 dark:text-sapphire-300">
                      No members in this team.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Repos Tab */}
      {tab === "repos" && (
        <div className="space-y-4">
          {isAdmin && (
            <form onSubmit={handleAddRepo} className="flex gap-2">
              <Input
                placeholder="Repo name"
                value={newRepo}
                onChange={(e) => setNewRepo(e.target.value)}
                className="max-w-xs"
              />
              <select
                value={newRepoPermission}
                onChange={(e) => setNewRepoPermission(e.target.value)}
                className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="pull">Read</option>
                <option value="triage">Triage</option>
                <option value="push">Write</option>
                <option value="maintain">Maintain</option>
                {isOwner && <option value="admin">Admin</option>}
              </select>
              <Button type="submit" disabled={addingRepo || !newRepo.trim()}>
                {addingRepo ? "Adding..." : "Add"}
              </Button>
            </form>
          )}

          <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Repo</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Permission</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {repos.map((r) => (
                  <tr key={r.name} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                    <td className="px-4 py-3">
                      <Link href={`/repos/${r.name}`} className="font-medium text-link hover:text-link-hover hover:underline">
                        {r.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      {getPermissionValue(r) === "admin" && !isOwner ? (
                        <Badge variant="destructive" className="text-xs">Admin</Badge>
                      ) : isAdmin ? (
                        <select
                          value={getPermissionValue(r)}
                          onChange={(e) => {
                            const currentPerm = getPermissionValue(r);
                            if (e.target.value !== currentPerm) {
                              setPendingPermChange({ repoName: r.name, current: currentPerm, next: e.target.value });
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
                      ) : (
                        <Badge variant="outline">{getPermissionDisplayLabel(getPermissionValue(r))}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isAdmin && (
                        <ConfirmDialog
                          title={`Remove ${r.name}?`}
                          description={`Remove team "${slug}" access to ${r.name}?`}
                          onConfirm={() => handleRemoveRepo(r.name)}
                          destructive
                          triggerLabel="Remove"
                        />
                      )}
                    </td>
                  </tr>
                ))}
                {repos.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-warm-400 dark:text-sapphire-300">
                      No repos assigned to this team.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Permission Change Confirmation */}
      {pendingPermChange && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-sapphire-950/40 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-950 p-6 shadow-2xl">
            <h3 className="text-lg font-semibold mb-1">Change Permission</h3>
            <p className="text-sm text-warm-500 dark:text-sapphire-200 mb-3">
              Update permission for <span className="font-medium">{pendingPermChange.repoName}</span>:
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
