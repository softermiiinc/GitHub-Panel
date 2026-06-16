"use client";

import { useEffect, useState, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { useRole } from "@/components/RoleContext";
import { EmptyState } from "@/components/EmptyState";
import { ResponsiveTable } from "@/components/ResponsiveTable";
import { RotateCw, BellOff } from "lucide-react";

interface NotificationEntry {
  id: string;
  action: string;
  target: string;
  message: string;
  status: string;
  error: string | null;
  createdAt: string;
}

const STATUS_STYLES: Record<string, string> = {
  sent: "bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-300",
  failed: "bg-danger-100 text-danger-700 dark:bg-danger-900/30 dark:text-danger-300",
  skipped: "bg-warm-100 text-warm-600 dark:bg-sapphire-800 dark:text-sapphire-300",
};

export default function NotificationsPage() {
  const { isViewer } = useRole();
  const [logs, setLogs] = useState<NotificationEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [retrying, setRetrying] = useState<string | null>(null);
  const limit = 50;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
      if (filter) params.set("status", filter);
      const res = await fetch(`/api/notifications?${params}`);
      if (res.ok) {
        const data = await res.json();
        setLogs(data.logs);
        setTotal(data.total);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [filter, offset]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  async function handleRetry(id: string) {
    setRetrying(id);
    try {
      await fetch(`/api/notifications/${id}/retry`, { method: "POST" });
      await fetchLogs();
    } catch {
      // silent
    } finally {
      setRetrying(null);
    }
  }

  if (isViewer) {
    return (
      <div className="space-y-6">
        <PageHeader title="Notifications" description="Webhook notification history" />
        <p className="text-warm-500 dark:text-sapphire-200">
          You need admin or owner access to view notification logs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Webhook notification history"
        actions={
          <div className="flex items-center gap-2">
            {[null, "sent", "failed", "skipped"].map((s) => (
              <Button
                key={s ?? "all"}
                variant={filter === s ? "default" : "outline"}
                size="sm"
                onClick={() => { setFilter(s); setOffset(0); }}
              >
                {s ?? "All"}
              </Button>
            ))}
          </div>
        }
      />

      {loading ? (
        <div className="text-warm-500 dark:text-sapphire-200">Loading notifications...</div>
      ) : logs.length === 0 ? (
        <EmptyState icon={BellOff} title="No notifications found" description="Webhook notifications will appear here once triggered" />
      ) : (
        <>
          <ResponsiveTable>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Time</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Action</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Target</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Error</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider"></th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                    <td className="px-4 py-3 text-warm-500 dark:text-sapphire-200 text-xs whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-medium">{log.action}</td>
                    <td className="px-4 py-3 font-mono text-xs">{log.target}</td>
                    <td className="px-4 py-3">
                      <Badge className={STATUS_STYLES[log.status] ?? ""}>
                        {log.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-warm-500 dark:text-sapphire-300 max-w-xs truncate">
                      {log.error || "—"}
                    </td>
                    <td className="px-4 py-3">
                      {(log.status === "failed" || log.status === "skipped") && (
                        <button
                          onClick={() => handleRetry(log.id)}
                          disabled={retrying === log.id}
                          className="inline-flex items-center gap-1 text-xs text-brand-500 hover:text-brand-600 disabled:opacity-50"
                        >
                          <RotateCw className={`h-3.5 w-3.5 ${retrying === log.id ? "animate-spin" : ""}`} />
                          Retry
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>

          {/* Pagination */}
          <div className="flex items-center justify-between text-sm text-warm-500 dark:text-sapphire-200">
            <span>
              Showing {offset + 1}–{Math.min(offset + limit, total)} of {total}
            </span>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - limit))}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={offset + limit >= total}
                onClick={() => setOffset(offset + limit)}
              >
                Next
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
