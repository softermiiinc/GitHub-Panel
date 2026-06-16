"use client";

import { useEffect, useState } from "react";
import { RepoTable } from "@/components/RepoTable";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { useRole } from "@/components/RoleContext";
import { Plus, X } from "lucide-react";
import { useToast } from "@/components/Toast";

interface Repo {
  name: string;
  visibility: string;
  updated_at: string;
  description: string | null;
}

const GITIGNORE_TEMPLATES = [
  "", "Node", "Python", "Go", "Java", "Ruby", "Rust", "Swift",
  "VisualStudio", "JetBrains", "Unity", "Terraform",
];

const LICENSE_TEMPLATES = [
  { value: "", label: "None" },
  { value: "mit", label: "MIT" },
  { value: "apache-2.0", label: "Apache 2.0" },
  { value: "gpl-3.0", label: "GPL 3.0" },
  { value: "bsd-2-clause", label: "BSD 2-Clause" },
  { value: "bsd-3-clause", label: "BSD 3-Clause" },
  { value: "mpl-2.0", label: "MPL 2.0" },
];

export default function ReposPage() {
  const { isViewer, isOwner } = useRole();
  const { toast } = useToast();
  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    visibility: "private" as "public" | "private" | "internal",
    auto_init: true,
    gitignore_template: "",
    license_template: "",
  });

  useEffect(() => {
    async function fetchRepos() {
      try {
        const res = await fetch("/api/repos");
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error || "Failed to load repos");
          return;
        }
        setRepos(await res.json());
      } catch {
        setError("Failed to load repos");
      } finally {
        setLoading(false);
      }
    }
    fetchRepos();
  }, []);

  async function handleCreate() {
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to create repository");
        return;
      }
      const data = await res.json();
      setRepos((prev) => [
        {
          name: data.repo.name,
          visibility: data.repo.visibility,
          updated_at: data.repo.updated_at,
          description: data.repo.description,
        },
        ...prev,
      ]);
      setShowCreate(false);
      setForm({ name: "", description: "", visibility: "private", auto_init: true, gitignore_template: "", license_template: "" });
      toast("success", "Repository created");
    } catch {
      setError("Failed to create repository");
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Repositories" description="Manage repository access and settings" />
        <div className="space-y-4">
          <div className="h-10 w-64 rounded-lg bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
          <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Repositories"
        description="Manage repository access and settings"
        actions={
          !isViewer ? (
            <Button onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4 mr-1" />
              New Repository
            </Button>
          ) : undefined
        }
      />

      {error && <p className="text-sm text-danger-600">{error}</p>}

      {/* Create Repo Dialog */}
      {showCreate && (
        <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-semibold">Create New Repository</h3>
            <button onClick={() => setShowCreate(false)} className="text-warm-400 hover:text-warm-600 dark:text-sapphire-400 dark:hover:text-white">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Repository Name *</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="my-new-repo"
                className="w-full rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="A short description of this repository"
                className="w-full rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Visibility</label>
              <div className="flex gap-3">
                {(["private", "internal", "public"] as const).map((v) => (
                  <label key={v} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="visibility"
                      checked={form.visibility === v}
                      onChange={() => setForm({ ...form, visibility: v })}
                      disabled={v === "public" && !isOwner}
                    />
                    <span className="text-sm capitalize">{v}</span>
                    {v === "public" && !isOwner && (
                      <span className="text-2xs text-warm-400">(Owner only)</span>
                    )}
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">.gitignore Template</label>
                <select
                  value={form.gitignore_template}
                  onChange={(e) => setForm({ ...form, gitignore_template: e.target.value })}
                  className="w-full rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                >
                  <option value="">None</option>
                  {GITIGNORE_TEMPLATES.filter(Boolean).map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">License</label>
                <select
                  value={form.license_template}
                  onChange={(e) => setForm({ ...form, license_template: e.target.value })}
                  className="w-full rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                >
                  {LICENSE_TEMPLATES.map((l) => (
                    <option key={l.value} value={l.value}>{l.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={form.auto_init}
                onChange={(e) => setForm({ ...form, auto_init: e.target.checked })}
              />
              <span className="text-sm">Initialize with README</span>
            </label>

            <div className="flex gap-2 pt-2">
              <Button onClick={handleCreate} disabled={creating || !form.name.trim()}>
                {creating ? "Creating..." : "Create Repository"}
              </Button>
              <Button variant="outline" onClick={() => setShowCreate(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}

      <RepoTable repos={repos} />
    </div>
  );
}
