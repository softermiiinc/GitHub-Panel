"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { Breadcrumb } from "@/components/Breadcrumb";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/PageHeader";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { ResponsiveTable } from "@/components/ResponsiveTable";
import { useRole } from "@/components/RoleContext";

interface Entry {
  id: string;
  username: string;
  decision: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  notes: string | null;
}

interface Cycle {
  id: string;
  name: string;
  status: string;
  createdBy: string;
  createdAt: string;
  entries: Entry[];
}

export default function AccessReviewDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { isOwner } = useRole();
  const [cycle, setCycle] = useState<Cycle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<string | null>(null);

  useEffect(() => {
    fetchCycle();
  }, [id]);

  async function fetchCycle() {
    try {
      const res = await fetch(`/api/access-reviews/${id}`);
      if (res.ok) setCycle(await res.json());
      else setError("Failed to load review cycle");
    } catch {
      setError("Failed to load review cycle");
    } finally {
      setLoading(false);
    }
  }

  async function handleDecision(entryId: string, decision: "confirmed" | "revoked") {
    setError(null);
    try {
      const res = await fetch(`/api/access-reviews/${id}/entries/${entryId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Failed to update entry");
        return;
      }
      fetchCycle();
    } catch {
      setError("Failed to update entry");
    }
  }

  async function handleBulkConfirm() {
    if (!cycle) return;
    const pending = cycle.entries.filter((e) => e.decision === "pending");
    for (const entry of pending) {
      await handleDecision(entry.id, "confirmed");
    }
  }

  async function handleComplete() {
    try {
      await fetch(`/api/access-reviews/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "completed" }),
      });
      fetchCycle();
    } catch {
      setError("Failed to complete cycle");
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Access Review" description="Loading..." />
        <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
      </div>
    );
  }

  if (!cycle) {
    return <p className="text-danger-600">Review cycle not found.</p>;
  }

  const entries = filter
    ? cycle.entries.filter((e) => e.decision === filter)
    : cycle.entries;

  const pending = cycle.entries.filter((e) => e.decision === "pending").length;
  const confirmed = cycle.entries.filter((e) => e.decision === "confirmed").length;
  const revoked = cycle.entries.filter((e) => e.decision === "revoked").length;
  const progress = cycle.entries.length > 0
    ? Math.round(((confirmed + revoked) / cycle.entries.length) * 100)
    : 0;

  const decisionColors: Record<string, string> = {
    pending: "bg-info-100 text-info-700 dark:bg-info-900/30 dark:text-info-300",
    confirmed: "bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-300",
    revoked: "bg-danger-100 text-danger-700 dark:bg-danger-900/30 dark:text-danger-300",
  };

  return (
    <div className="space-y-6">
      <Breadcrumb items={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Access Reviews", href: "/access-reviews" },
        { label: cycle.name },
      ]} />

      <PageHeader
        title={cycle.name}
        description={`Created by ${cycle.createdBy} on ${new Date(cycle.createdAt).toLocaleDateString()}`}
        actions={
          isOwner && cycle.status === "open" && pending === 0 ? (
            <Button onClick={handleComplete} size="sm">Complete Review</Button>
          ) : undefined
        }
      />

      {error && <p className="text-sm text-danger-600">{error}</p>}

      {/* Progress */}
      <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4">
        <div className="flex items-center justify-between text-sm mb-2">
          <div className="flex gap-4">
            <span>{cycle.entries.length} total</span>
            <span className="text-success-600">{confirmed} confirmed</span>
            <span className="text-danger-500">{revoked} revoked</span>
            <span className="text-info-500">{pending} pending</span>
          </div>
          <span className="font-medium">{progress}%</span>
        </div>
        <div className="w-full h-2 rounded-full bg-warm-200 dark:bg-sapphire-700 overflow-hidden">
          <div className="h-full rounded-full bg-success-500 transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* Filters + Bulk */}
      <div className="flex items-center gap-2">
        {[null, "pending", "confirmed", "revoked"].map((f) => (
          <Button
            key={f ?? "all"}
            variant={filter === f ? "default" : "outline"}
            size="sm"
            onClick={() => setFilter(f)}
          >
            {f ?? "All"}
          </Button>
        ))}
        {isOwner && cycle.status === "open" && pending > 0 && (
          <ConfirmDialog
            title="Bulk Confirm All"
            description={`This will confirm access for all ${pending} pending members.`}
            onConfirm={handleBulkConfirm}
            triggerLabel={`Confirm all ${pending} pending`}
          />
        )}
      </div>

      {/* Entries */}
      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Member</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Decision</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Reviewed By</th>
              {isOwner && cycle.status === "open" && (
                <th className="px-4 py-3 text-right text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Actions</th>
              )}
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => (
              <tr key={e.id} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15">
                <td className="px-4 py-3">
                  <Link href={`/members/${e.username}`} className="font-medium hover:underline">
                    {e.username}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  <Badge className={decisionColors[e.decision] ?? ""}>{e.decision}</Badge>
                </td>
                <td className="px-4 py-3 text-xs text-warm-500 dark:text-sapphire-300">
                  {e.reviewedBy ? `${e.reviewedBy} · ${new Date(e.reviewedAt!).toLocaleDateString()}` : "—"}
                </td>
                {isOwner && cycle.status === "open" && (
                  <td className="px-4 py-3 text-right">
                    {e.decision === "pending" && (
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="outline" onClick={() => handleDecision(e.id, "confirmed")}>
                          Confirm
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => handleDecision(e.id, "revoked")}>
                          Revoke
                        </Button>
                      </div>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </ResponsiveTable>
    </div>
  );
}
