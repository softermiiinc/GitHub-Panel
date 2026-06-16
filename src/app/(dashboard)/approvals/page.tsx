"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { getActionLabel } from "@/lib/action-labels";
import { TargetLink } from "@/components/TargetLink";
import { useRole } from "@/components/RoleContext";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ResponsiveTable } from "@/components/ResponsiveTable";
import { cn } from "@/lib/utils";
import { ClipboardCheck } from "lucide-react";

interface Approval {
  id: string;
  action: string;
  target: string;
  details: string | null;
  requestedBy: string;
  requester?: { githubUsername: string; name: string | null };
  status: string;
  reviewedBy: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

type StatusFilter = "pending" | "approved" | "rejected" | "all";

export default function ApprovalsPage() {
  const { isAdmin } = useRole();
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("pending");
  const [processing, setProcessing] = useState<string | null>(null);

  useEffect(() => {
    fetchApprovals();
  }, [filter]);

  async function fetchApprovals() {
    setLoading(true);
    setError(null);
    try {
      const params = filter !== "all" ? `?status=${filter}` : "";
      const res = await fetch(`/api/approvals${params}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to load approvals");
        return;
      }
      setApprovals(await res.json());
    } catch {
      setError("Failed to load approvals");
    } finally {
      setLoading(false);
    }
  }

  async function handleApprove(id: string) {
    setProcessing(id);
    setError(null);
    try {
      const res = await fetch(`/api/approvals/${id}/approve`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to approve");
        return;
      }
      fetchApprovals();
    } catch {
      setError("Failed to approve");
    } finally {
      setProcessing(null);
    }
  }

  async function handleReject(id: string) {
    setProcessing(id);
    setError(null);
    try {
      const res = await fetch(`/api/approvals/${id}/reject`, { method: "POST" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to reject");
        return;
      }
      fetchApprovals();
    } catch {
      setError("Failed to reject");
    } finally {
      setProcessing(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Approvals" description="Review and manage pending action requests" />

      {error && <p className="text-sm text-danger-600">{error}</p>}

      <div className="inline-flex rounded-lg bg-warm-100 dark:bg-sapphire-800/80 p-1">
        {(["pending", "approved", "rejected", "all"] as StatusFilter[]).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={cn(
              "rounded-md px-3 py-1.5 text-xs font-medium transition-all",
              filter === s
                ? "bg-white dark:bg-sapphire-700 text-sapphire-800 dark:text-warm-100 shadow-sm"
                : "text-warm-500 dark:text-sapphire-200 hover:text-warm-700 dark:hover:text-warm-300"
            )}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>

      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Time</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Requested By</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Action</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Target</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Status</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-warm-400 dark:text-sapphire-300">
                  Loading...
                </td>
              </tr>
            ) : approvals.length === 0 ? (
              <tr>
                <td colSpan={6}>
                  <EmptyState icon={ClipboardCheck} title="No approvals found" description="Action requests requiring approval will appear here" />
                </td>
              </tr>
            ) : (
              approvals.map((a) => (
                <tr key={a.id} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                  <td className="px-4 py-3 text-warm-500 dark:text-sapphire-200">
                    {new Date(a.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {a.requester?.githubUsername || a.requestedBy}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{getActionLabel(a.action)}</Badge>
                  </td>
                  <td className="px-4 py-3 font-medium">
                    <TargetLink action={a.action} target={a.target} />
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        a.status === "approved"
                          ? "success"
                          : a.status === "rejected"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {a.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    {a.status === "pending" && isAdmin && (
                      <div className="flex justify-end gap-2">
                        <ConfirmDialog
                          title="Approve action?"
                          description={`Approve ${a.action} on ${a.target}? This will execute the action immediately.`}
                          onConfirm={() => handleApprove(a.id)}
                          triggerLabel="Approve"
                          loading={processing === a.id}
                        />
                        <ConfirmDialog
                          title="Reject action?"
                          description={`Reject ${a.action} on ${a.target}? The action will not be executed.`}
                          onConfirm={() => handleReject(a.id)}
                          destructive
                          triggerLabel="Reject"
                          loading={processing === a.id}
                        />
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ResponsiveTable>
    </div>
  );
}
