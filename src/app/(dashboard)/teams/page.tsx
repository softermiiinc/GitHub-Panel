"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TeamCard } from "@/components/TeamCard";
import { PageHeader } from "@/components/PageHeader";
import { useRole } from "@/components/RoleContext";
import { EmptyState } from "@/components/EmptyState";
import { GitBranch, X } from "lucide-react";
import { useToast } from "@/components/Toast";

interface Team {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  privacy: string;
  members_count: number;
  repos_count: number;
  parent?: { id: number; name: string; slug: string } | null;
}

export default function TeamsPage() {
  const { isAdmin } = useRole();
  const { toast } = useToast();
  const [teams, setTeams] = useState<Team[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newPrivacy, setNewPrivacy] = useState<"closed" | "secret">("closed");
  const [newParentId, setNewParentId] = useState<string>("");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    fetchTeams();
  }, []);

  async function fetchTeams() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/teams");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to load teams");
        return;
      }
      setTeams(await res.json());
    } catch {
      setError("Failed to load teams");
    } finally {
      setLoading(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/teams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          description: newDesc.trim() || undefined,
          privacy: newParentId ? "closed" : newPrivacy,
          parent_team_id: newParentId ? Number(newParentId) : undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to create team");
        return;
      }
      setNewName("");
      setNewDesc("");
      setNewParentId("");
      setShowCreate(false);
      fetchTeams();
      toast("success", "Team created");
    } catch {
      setError("Failed to create team");
    } finally {
      setCreating(false);
    }
  }

  // Build child count map
  const childCountMap = new Map<number, number>();
  for (const team of teams) {
    if (team.parent?.id) {
      childCountMap.set(team.parent.id, (childCountMap.get(team.parent.id) || 0) + 1);
    }
  }

  // Separate root teams and child teams
  const filtered = teams.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase())
  );
  const rootTeams = filtered.filter((t) => !t.parent);
  const childTeams = filtered.filter((t) => t.parent);

  // Group children by parent
  const childrenByParent = new Map<number, Team[]>();
  for (const team of childTeams) {
    if (team.parent) {
      const list = childrenByParent.get(team.parent.id) || [];
      list.push(team);
      childrenByParent.set(team.parent.id, list);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Teams" description="Organize members into teams and manage access" />
        <div className="space-y-4">
          <div className="h-10 w-64 rounded-lg bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-32 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teams"
        description="Organize members into teams and manage access"
        actions={
          isAdmin ? (
            <Button onClick={() => setShowCreate(!showCreate)}>
              {showCreate ? "Cancel" : "Create Team"}
            </Button>
          ) : undefined
        }
      />

      {error && <p className="text-sm text-danger-600">{error}</p>}

      {isAdmin && showCreate && (
        <form
          onSubmit={handleCreate}
          className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4 space-y-3"
        >
          <Input
            placeholder="Team name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
          />
          <Input
            placeholder="Description (optional)"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
          />
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="privacy"
                checked={newPrivacy === "closed"}
                onChange={() => setNewPrivacy("closed")}
                disabled={!!newParentId}
              />
              Visible
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="radio"
                name="privacy"
                checked={newPrivacy === "secret"}
                onChange={() => setNewPrivacy("secret")}
                disabled={!!newParentId}
              />
              Secret
            </label>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Parent Team (optional)</label>
            <select
              value={newParentId}
              onChange={(e) => setNewParentId(e.target.value)}
              className="w-full rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
            >
              <option value="">None (top-level team)</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            {newParentId && (
              <p className="mt-1 text-xs text-warm-400 dark:text-sapphire-300">
                Child teams are always visible (closed privacy).
              </p>
            )}
          </div>
          <Button type="submit" disabled={creating || !newName.trim()}>
            {creating ? "Creating..." : "Create"}
          </Button>
        </form>
      )}

      <div className="relative max-w-sm">
        <Input
          placeholder="Search teams..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {search && (
          <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-warm-400 hover:text-warm-600 dark:text-sapphire-400 dark:hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Root teams */}
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rootTeams.map((team) => (
            <TeamCard
              key={team.slug}
              slug={team.slug}
              name={team.name}
              description={team.description}
              privacy={team.privacy}
              membersCount={team.members_count}
              reposCount={team.repos_count}
              childCount={childCountMap.get(team.id)}
            />
          ))}
        </div>

        {/* Child teams grouped by parent */}
        {Array.from(childrenByParent.entries()).map(([parentId, children]) => {
          const parentTeam = teams.find((t) => t.id === parentId);
          if (!parentTeam) return null;
          // Skip if parent is already in root (children shown inline would be redundant)
          // Show them under a labeled section
          return (
            <div key={parentId}>
              <p className="mb-3 text-xs font-semibold text-warm-400 dark:text-sapphire-300 uppercase tracking-wider flex items-center gap-1.5">
                <GitBranch className="h-3.5 w-3.5" />
                Sub-teams of {parentTeam.name}
              </p>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 pl-4 border-l-2 border-warm-200/60 dark:border-sapphire-700/40">
                {children.map((team) => (
                  <TeamCard
                    key={team.slug}
                    slug={team.slug}
                    name={team.name}
                    description={team.description}
                    privacy={team.privacy}
                    membersCount={team.members_count}
                    reposCount={team.repos_count}
                    parentName={parentTeam.name}
                    childCount={childCountMap.get(team.id)}
                  />
                ))}
              </div>
            </div>
          );
        })}

        {teams.length === 0 && (
          <EmptyState icon={GitBranch} title="No teams yet" description="Create a team to organize members and manage repo access" />
        )}
      </div>
    </div>
  );
}
