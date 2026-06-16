"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { useRole } from "@/components/RoleContext";
import { ClipboardCheck } from "lucide-react";
import { useToast } from "@/components/Toast";

interface ReviewCycle {
  id: string;
  name: string;
  status: string;
  createdBy: string;
  createdAt: string;
  completedAt: string | null;
  totalEntries: number;
  pending: number;
  confirmed: number;
  revoked: number;
}

export default function AccessReviewsPage() {
  const { isOwner } = useRole();
  const { toast } = useToast();
  const [cycles, setCycles] = useState<ReviewCycle[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCycles();
  }, []);

  async function fetchCycles() {
    try {
      const res = await fetch("/api/access-reviews");
      if (res.ok) setCycles(await res.json());
    } catch { /* silent */ }
    finally { setLoading(false); }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/access-reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim() }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Failed to create review");
        return;
      }
      setNewName("");
      setShowCreate(false);
      fetchCycles();
      toast("success", "Review cycle created");
    } catch {
      setError("Failed to create review");
    } finally {
      setCreating(false);
    }
  }

  const statusColors: Record<string, string> = {
    open: "bg-info-100 text-info-700 dark:bg-info-900/30 dark:text-info-300",
    completed: "bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-300",
    cancelled: "bg-warm-100 text-warm-600 dark:bg-sapphire-800 dark:text-sapphire-300",
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Access Reviews" description="Periodic access certification for organization members" />
        <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Access Reviews"
        description="Periodic access certification for organization members"
        actions={
          isOwner ? (
            <Button onClick={() => setShowCreate(!showCreate)}>
              {showCreate ? "Cancel" : "New Review Cycle"}
            </Button>
          ) : undefined
        }
      />

      {error && <p className="text-sm text-danger-600">{error}</p>}

      {showCreate && (
        <form onSubmit={handleCreate} className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4 flex gap-2">
          <Input
            placeholder="Review cycle name (e.g., Q1 2026 Access Review)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="flex-1"
          />
          <Button type="submit" disabled={creating || !newName.trim()}>
            {creating ? "Creating..." : "Create"}
          </Button>
        </form>
      )}

      {cycles.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title="No access reviews" description="Create a review cycle to certify member access" />
      ) : (
        <div className="space-y-3">
          {cycles.map((c) => {
            const progress = c.totalEntries > 0
              ? Math.round(((c.confirmed + c.revoked) / c.totalEntries) * 100)
              : 0;
            return (
              <Link
                key={c.id}
                href={`/access-reviews/${c.id}`}
                className="block rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-5 hover:border-warm-400 dark:hover:border-sapphire-500 transition-colors"
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <h3 className="font-semibold">{c.name}</h3>
                    <Badge className={statusColors[c.status] ?? ""}>{c.status}</Badge>
                  </div>
                  <span className="text-xs text-warm-400 dark:text-sapphire-300">
                    by {c.createdBy} · {new Date(c.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <span className="text-warm-500 dark:text-sapphire-200">{c.totalEntries} members</span>
                  <span className="text-success-600">{c.confirmed} confirmed</span>
                  <span className="text-danger-500">{c.revoked} revoked</span>
                  <span className="text-info-500">{c.pending} pending</span>
                  <span className="ml-auto text-xs text-warm-400">{progress}% reviewed</span>
                </div>
                <div className="mt-2 w-full h-1.5 rounded-full bg-warm-200 dark:bg-sapphire-700 overflow-hidden">
                  <div className="h-full rounded-full bg-success-500 transition-all" style={{ width: `${progress}%` }} />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
