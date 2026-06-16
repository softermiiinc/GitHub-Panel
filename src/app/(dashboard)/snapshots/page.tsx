"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { useRole } from "@/components/RoleContext";
import { useToast } from "@/components/Toast";
import { Camera, ArrowRightLeft, Plus, Minus, Trash2 } from "lucide-react";

interface Snapshot { id: string; name: string; createdBy: string; createdAt: string }

interface DiffResult {
  snapshotA: { id: string; name: string; date: string };
  snapshotB: { id: string; name: string; date: string };
  diff: {
    members: { added: { login: string }[]; removed: { login: string }[] };
    teams: { added: string[]; removed: string[] };
    repos: { added: string[]; removed: string[] };
    membershipChanges: { team: string; added: string[]; removed: string[] }[];
  };
}

export default function SnapshotsPage() {
  const { isAdmin } = useRole();
  const { toast } = useToast();
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [snapshotName, setSnapshotName] = useState("");

  // Compare
  const [compareA, setCompareA] = useState("");
  const [compareB, setCompareB] = useState("");
  const [comparing, setComparing] = useState(false);
  const [diff, setDiff] = useState<DiffResult | null>(null);

  useEffect(() => {
    fetchSnapshots();
  }, []);

  async function fetchSnapshots() {
    try {
      const res = await fetch("/api/snapshots");
      if (res.ok) setSnapshots(await res.json());
    } finally { setLoading(false); }
  }

  async function handleCreate() {
    setCreating(true);
    try {
      const res = await fetch("/api/snapshots", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: snapshotName.trim() || undefined }),
      });
      if (res.ok) {
        toast("success", "Snapshot created");
        setSnapshotName("");
        fetchSnapshots();
      } else {
        const data = await res.json().catch(() => ({}));
        toast("error", data.error || "Failed to create snapshot");
      }
    } catch { toast("error", "Failed"); }
    finally { setCreating(false); }
  }

  async function handleDelete(id: string) {
    try {
      const res = await fetch("/api/snapshots", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ snapshotId: id }),
      });
      if (res.ok) {
        setSnapshots((prev) => prev.filter((s) => s.id !== id));
        toast("success", "Snapshot deleted");
      }
    } catch { toast("error", "Failed to delete"); }
  }

  async function handleCompare() {
    if (!compareA || !compareB || compareA === compareB) return;
    setComparing(true);
    setDiff(null);
    try {
      const res = await fetch(`/api/snapshots/compare?a=${compareA}&b=${compareB}`);
      if (res.ok) setDiff(await res.json());
      else toast("error", "Comparison failed");
    } catch { toast("error", "Comparison failed"); }
    finally { setComparing(false); }
  }

  const hasDiff = diff && (
    diff.diff.members.added.length > 0 || diff.diff.members.removed.length > 0 ||
    diff.diff.teams.added.length > 0 || diff.diff.teams.removed.length > 0 ||
    diff.diff.repos.added.length > 0 || diff.diff.repos.removed.length > 0 ||
    diff.diff.membershipChanges.length > 0
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Snapshots" description="Save and compare organization state over time" />

      {/* Create */}
      {isAdmin && (
        <div className="flex gap-2">
          <Input placeholder="Snapshot name (optional)" value={snapshotName} onChange={(e) => setSnapshotName(e.target.value)} className="max-w-xs" />
          <Button onClick={handleCreate} disabled={creating} className="gap-2">
            <Camera className="h-4 w-4" />
            {creating ? "Creating..." : "Take Snapshot"}
          </Button>
        </div>
      )}

      {/* Compare */}
      {snapshots.length >= 2 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <ArrowRightLeft className="h-4 w-4" /> Compare Snapshots
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-3 flex-wrap items-end">
              <div>
                <label className="block text-xs text-warm-400 mb-1">Before</label>
                <select value={compareA} onChange={(e) => setCompareA(e.target.value)} className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20">
                  <option value="">Select...</option>
                  {snapshots.map((s) => <option key={s.id} value={s.id}>{s.name} ({new Date(s.createdAt).toLocaleDateString()})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs text-warm-400 mb-1">After</label>
                <select value={compareB} onChange={(e) => setCompareB(e.target.value)} className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20">
                  <option value="">Select...</option>
                  {snapshots.map((s) => <option key={s.id} value={s.id}>{s.name} ({new Date(s.createdAt).toLocaleDateString()})</option>)}
                </select>
              </div>
              <Button onClick={handleCompare} disabled={comparing || !compareA || !compareB || compareA === compareB} size="sm">
                {comparing ? "Comparing..." : "Compare"}
              </Button>
            </div>

            {/* Diff Results */}
            {diff && (
              <div className="space-y-4 mt-4">
                <div className="text-xs text-warm-400">
                  {diff.snapshotA.name} → {diff.snapshotB.name}
                </div>

                {!hasDiff && <p className="text-sm text-warm-500">No changes detected.</p>}

                {(diff.diff.members.added.length > 0 || diff.diff.members.removed.length > 0) && (
                  <div>
                    <h4 className="text-xs font-medium text-warm-400 uppercase tracking-wider mb-2">Members</h4>
                    <div className="space-y-1">
                      {diff.diff.members.added.map((m) => (
                        <div key={m.login} className="flex items-center gap-2 text-sm">
                          <Plus className="h-3 w-3 text-success-500" />
                          <span className="text-success-600 dark:text-success-300">{m.login}</span>
                          <Badge variant="success" className="text-2xs">added</Badge>
                        </div>
                      ))}
                      {diff.diff.members.removed.map((m) => (
                        <div key={m.login} className="flex items-center gap-2 text-sm">
                          <Minus className="h-3 w-3 text-danger-500" />
                          <span className="text-danger-600 dark:text-danger-300">{m.login}</span>
                          <Badge variant="destructive" className="text-2xs">removed</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(diff.diff.teams.added.length > 0 || diff.diff.teams.removed.length > 0) && (
                  <div>
                    <h4 className="text-xs font-medium text-warm-400 uppercase tracking-wider mb-2">Teams</h4>
                    <div className="space-y-1">
                      {diff.diff.teams.added.map((t) => (
                        <div key={t} className="flex items-center gap-2 text-sm">
                          <Plus className="h-3 w-3 text-success-500" /><span>{t}</span><Badge variant="success" className="text-2xs">created</Badge>
                        </div>
                      ))}
                      {diff.diff.teams.removed.map((t) => (
                        <div key={t} className="flex items-center gap-2 text-sm">
                          <Minus className="h-3 w-3 text-danger-500" /><span>{t}</span><Badge variant="destructive" className="text-2xs">deleted</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {diff.diff.membershipChanges.length > 0 && (
                  <div>
                    <h4 className="text-xs font-medium text-warm-400 uppercase tracking-wider mb-2">Team Membership Changes</h4>
                    {diff.diff.membershipChanges.map((c) => (
                      <div key={c.team} className="mb-2">
                        <p className="text-sm font-medium">{c.team}</p>
                        {c.added.map((u) => (
                          <div key={u} className="flex items-center gap-2 text-xs ml-4">
                            <Plus className="h-3 w-3 text-success-500" /><span>{u}</span>
                          </div>
                        ))}
                        {c.removed.map((u) => (
                          <div key={u} className="flex items-center gap-2 text-xs ml-4">
                            <Minus className="h-3 w-3 text-danger-500" /><span>{u}</span>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Snapshots list */}
      {loading ? (
        <div className="space-y-4">
          <div className="h-10 w-64 rounded-lg bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
          <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
        </div>
      ) : snapshots.length === 0 ? (
        <p className="text-warm-500 dark:text-sapphire-200">No snapshots yet. Take one to get started.</p>
      ) : (
        <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Created By</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Date</th>
                {isAdmin && <th className="px-4 py-3 text-right text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {snapshots.map((s) => (
                <tr key={s.id} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                  <td className="px-4 py-3 font-medium">{s.name}</td>
                  <td className="px-4 py-3 text-warm-500 dark:text-sapphire-200">{s.createdBy}</td>
                  <td className="px-4 py-3 text-warm-500 dark:text-sapphire-200">{new Date(s.createdAt).toLocaleString()}</td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => handleDelete(s.id)} className="text-warm-400 hover:text-danger-500">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
