"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { getActionLabel } from "@/lib/action-labels";
import { TargetLink } from "@/components/TargetLink";
import { EmptyState } from "@/components/EmptyState";
import { ResponsiveTable } from "@/components/ResponsiveTable";
import { FileText } from "lucide-react";

interface AuditLog {
  id: string;
  action: string;
  target: string;
  details: string | null;
  status: string;
  createdAt: string;
  panelUser: {
    name: string | null;
    githubUsername: string;
  };
}

interface AuditLogTableProps {
  limit?: number;
}

export function AuditLogTable({ limit }: AuditLogTableProps) {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [targetFilter, setTargetFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  const fetchLogs = useCallback(async (action: string, target: string, from?: string, to?: string) => {
    setLoading(true);
    const params = new URLSearchParams();
    if (action) params.set("action", action);
    if (target) params.set("target", target);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (limit) params.set("limit", String(limit));

    try {
      const res = await fetch(`/api/audit?${params}`);
      if (res.ok) {
        setLogs(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, [limit]);

  // Fetch immediately on mount
  useEffect(() => {
    fetchLogs("", "");
  }, [fetchLogs]);

  // Debounce filter changes (400ms)
  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      fetchLogs(actionFilter, targetFilter, fromDate || undefined, toDate || undefined);
    }, 400);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [actionFilter, targetFilter, fromDate, toDate, fetchLogs]);

  return (
    <div className="space-y-4">
      {!limit && (
        <div className="flex flex-wrap gap-4">
          <Input
            placeholder="Filter by action..."
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="max-w-xs"
            aria-label="Filter by action"
          />
          <Input
            placeholder="Filter by target..."
            value={targetFilter}
            onChange={(e) => setTargetFilter(e.target.value)}
            className="max-w-xs"
            aria-label="Filter by target"
          />
          <Input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="max-w-[160px]"
            aria-label="From date"
          />
          <Input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="max-w-[160px]"
            aria-label="To date"
          />
        </div>
      )}
      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">
                Time
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">
                User
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">
                Action
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">
                Target
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-8 text-center text-warm-400 dark:text-sapphire-300"
                >
                  Loading...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState icon={FileText} title="No audit log entries" description="Actions performed through the panel will be logged here" />
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr
                  key={log.id}
                  className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20"
                >
                  <td className="px-4 py-3 text-warm-500 dark:text-sapphire-200">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-medium">
                    {log.panelUser.name || log.panelUser.githubUsername}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline">{getActionLabel(log.action)}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <TargetLink action={log.action} target={log.target} />
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        log.status === "success"
                          ? "success"
                          : log.status === "failed"
                            ? "destructive"
                            : "warning"
                      }
                    >
                      {log.status}
                    </Badge>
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
