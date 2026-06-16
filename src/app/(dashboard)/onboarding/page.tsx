"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useRole } from "@/components/RoleContext";
import { useToast } from "@/components/Toast";
import { UserPlus } from "lucide-react";

interface Team { slug: string; name: string }
interface Template {
  id: string;
  name: string;
  description: string;
  teams: { slug: string; role: "member" | "maintainer" }[];
}

export default function OnboardingPage() {
  const { isAdmin } = useRole();
  const { toast } = useToast();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [allTeams, setAllTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);

  // Create form
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newTeams, setNewTeams] = useState<{ slug: string; role: "member" | "maintainer" }[]>([]);
  const [creating, setCreating] = useState(false);

  // Apply form
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [applyUsername, setApplyUsername] = useState("");
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    async function fetchData() {
      const [tRes, tmRes] = await Promise.all([
        fetch("/api/templates"),
        fetch("/api/teams"),
      ]);
      if (tRes.ok) setTemplates(await tRes.json());
      if (tmRes.ok) setAllTeams(await tmRes.json());
      setLoading(false);
    }
    fetchData();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim() || newTeams.length === 0) return;
    setCreating(true);
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim(), description: newDesc.trim(), teams: newTeams }),
      });
      if (res.ok) {
        const template = await res.json();
        setTemplates((prev) => [...prev, template]);
        setNewName(""); setNewDesc(""); setNewTeams([]); setShowCreate(false);
        toast("success", `Template "${template.name}" created`);
      } else {
        const data = await res.json().catch(() => ({}));
        toast("error", data.error || "Failed to create template");
      }
    } catch { toast("error", "Failed to create template"); }
    finally { setCreating(false); }
  }

  async function handleDelete(templateId: string) {
    try {
      const res = await fetch("/api/templates", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ templateId }),
      });
      if (res.ok) {
        setTemplates((prev) => prev.filter((t) => t.id !== templateId));
        toast("success", "Template deleted");
      }
    } catch { toast("error", "Failed to delete"); }
  }

  async function handleApply(templateId: string) {
    if (!applyUsername.trim()) return;
    setApplying(true);
    try {
      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "apply", templateId, username: applyUsername.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        toast("success", `Applied to ${applyUsername}: ${data.success} of ${data.total} teams added`);
        setApplyingId(null);
        setApplyUsername("");
      } else {
        toast("error", data.error || "Failed to apply template");
      }
    } catch { toast("error", "Failed to apply template"); }
    finally { setApplying(false); }
  }

  function toggleTeam(slug: string) {
    setNewTeams((prev) => {
      const exists = prev.find((t) => t.slug === slug);
      if (exists) return prev.filter((t) => t.slug !== slug);
      return [...prev, { slug, role: "member" }];
    });
  }

  function setTeamRole(slug: string, role: "member" | "maintainer") {
    setNewTeams((prev) => prev.map((t) => t.slug === slug ? { ...t, role } : t));
  }

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader title="Onboarding" description="Templates for onboarding new team members" />
        <p className="text-warm-500 dark:text-sapphire-200">You need admin access to manage onboarding templates.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Onboarding" description="Templates for onboarding new team members" />
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-40 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Onboarding"
        description="Create templates to quickly add new members to the right teams"
        actions={
          <Button onClick={() => setShowCreate(!showCreate)}>
            {showCreate ? "Cancel" : "Create Template"}
          </Button>
        }
      />

      {/* Create Form */}
      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4 space-y-4">
          <Input placeholder="Template name (e.g. Frontend Developer)" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <Input placeholder="Description (optional)" value={newDesc} onChange={(e) => setNewDesc(e.target.value)} />
          <div>
            <p className="text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider mb-2">Select teams</p>
            <div className="max-h-48 overflow-y-auto rounded-lg border border-warm-200/60 dark:border-sapphire-800/60 divide-y divide-warm-50 dark:divide-sapphire-800/50">
              {allTeams.map((team) => {
                const selected = newTeams.find((t) => t.slug === team.slug);
                return (
                  <div key={team.slug} className="flex items-center gap-3 px-3 py-2">
                    <input type="checkbox" checked={!!selected} onChange={() => toggleTeam(team.slug)} />
                    <span className="flex-1 text-sm">{team.name}</span>
                    {selected && (
                      <select
                        value={selected.role}
                        onChange={(e) => setTeamRole(team.slug, e.target.value as "member" | "maintainer")}
                        className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 px-2 py-1 text-xs focus:outline-none"
                      >
                        <option value="member">Member</option>
                        <option value="maintainer">Maintainer</option>
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <Button type="submit" disabled={creating || !newName.trim() || newTeams.length === 0}>
            {creating ? "Creating..." : "Create Template"}
          </Button>
        </form>
      )}

      {/* Templates */}
      {templates.length === 0 ? (
        <p className="text-warm-500 dark:text-sapphire-200">No templates yet. Create one to get started.</p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {templates.map((template) => (
            <Card key={template.id}>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{template.name}</CardTitle>
                  <ConfirmDialog
                    title={`Delete "${template.name}"?`}
                    description="This will permanently delete this onboarding template."
                    onConfirm={() => handleDelete(template.id)}
                    destructive
                    triggerLabel=""
                    loading={false}
                  />
                </div>
                {template.description && <CardDescription>{template.description}</CardDescription>}
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-1.5">
                  {template.teams.map((t) => (
                    <Badge key={t.slug} variant="secondary" className="text-xs">
                      {t.slug} ({t.role})
                    </Badge>
                  ))}
                </div>

                {applyingId === template.id ? (
                  <div className="flex gap-2">
                    <Input
                      placeholder="GitHub username"
                      value={applyUsername}
                      onChange={(e) => setApplyUsername(e.target.value)}
                      className="flex-1"
                    />
                    <Button size="sm" disabled={applying || !applyUsername.trim()} onClick={() => handleApply(template.id)}>
                      {applying ? "Applying..." : "Apply"}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => { setApplyingId(null); setApplyUsername(""); }}>
                      Cancel
                    </Button>
                  </div>
                ) : (
                  <Button size="sm" variant="outline" className="gap-2" onClick={() => setApplyingId(template.id)}>
                    <UserPlus className="h-3.5 w-3.5" />
                    Apply to User
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
