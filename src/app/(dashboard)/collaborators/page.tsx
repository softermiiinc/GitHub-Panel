"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ResponsiveTable } from "@/components/ResponsiveTable";
import { useRole } from "@/components/RoleContext";
import { Input } from "@/components/ui/input";
import { Users, X } from "lucide-react";

interface Collaborator {
  login: string;
  avatar_url: string;
  html_url: string;
}

export default function CollaboratorsPage() {
  const { isAdmin } = useRole();
  const [collaborators, setCollaborators] = useState<Collaborator[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    fetchCollaborators();
  }, []);

  async function fetchCollaborators() {
    setLoading(true);
    try {
      const res = await fetch("/api/collaborators");
      if (res.ok) setCollaborators(await res.json());
      else setError("Failed to load outside collaborators");
    } catch {
      setError("Failed to load outside collaborators");
    } finally {
      setLoading(false);
    }
  }

  async function handleRemove(username: string) {
    setError(null);
    try {
      const res = await fetch("/api/collaborators", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to remove collaborator");
        return;
      }
      setCollaborators((prev) => prev.filter((c) => c.login !== username));
      setSelected((prev) => { const s = new Set(prev); s.delete(username); return s; });
    } catch {
      setError("Failed to remove collaborator");
    }
  }

  async function handleBulkRemove() {
    setRemoving(true);
    setError(null);
    for (const username of selected) {
      await handleRemove(username);
    }
    setRemoving(false);
    setSelected(new Set());
  }

  function toggleSelect(login: string) {
    setSelected((prev) => {
      const s = new Set(prev);
      if (s.has(login)) s.delete(login);
      else s.add(login);
      return s;
    });
  }

  function toggleAll() {
    if (selected.size === filtered.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(filtered.map((c) => c.login)));
    }
  }

  const filtered = collaborators.filter((c) =>
    c.login.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Outside Collaborators" description="Manage external collaborators across your organization" />
        <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Outside Collaborators"
        description="Manage external collaborators across your organization"
        actions={
          isAdmin && selected.size > 0 ? (
            <ConfirmDialog
              title="Remove Selected Collaborators"
              description={`This will remove ${selected.size} outside collaborator(s) from all repositories in the organization.`}
              onConfirm={handleBulkRemove}
              triggerLabel={`Remove ${selected.size} selected`}
              destructive
              loading={removing}
            />
          ) : undefined
        }
      />

      {error && <p className="text-sm text-danger-600">{error}</p>}

      <div className="flex items-center gap-3">
        <div className="relative max-w-sm">
          <Input
            placeholder="Search collaborators..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-warm-400 hover:text-warm-600 dark:text-sapphire-400 dark:hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
        <Badge variant="secondary">{collaborators.length} total</Badge>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No outside collaborators"
          description={search ? "No matches found" : "Your organization has no outside collaborators"}
        />
      ) : (
        <ResponsiveTable>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                {isAdmin && (
                  <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={selected.size === filtered.length && filtered.length > 0}
                      onChange={toggleAll}
                    />
                  </th>
                )}
                <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Collaborator</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Profile</th>
                {isAdmin && (
                  <th className="px-4 py-3 text-right text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Actions</th>
                )}
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.login} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selected.has(c.login)}
                        onChange={() => toggleSelect(c.login)}
                      />
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarImage src={c.avatar_url} alt={c.login} />
                        <AvatarFallback>{c.login[0]}</AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{c.login}</span>
                      <Badge variant="outline" className="text-2xs">external</Badge>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <a
                      href={c.html_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-brand-500 hover:text-brand-600"
                    >
                      GitHub Profile
                    </a>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <ConfirmDialog
                        title={`Remove ${c.login}?`}
                        description={`This will remove ${c.login} as an outside collaborator from all repositories.`}
                        onConfirm={() => handleRemove(c.login)}
                        triggerLabel="Remove"
                        destructive
                      />
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </ResponsiveTable>
      )}
    </div>
  );
}
