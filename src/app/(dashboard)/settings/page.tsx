"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/PageHeader";
import { useRole } from "@/components/RoleContext";
import { useToast } from "@/components/Toast";
import { useUnsavedWarning } from "@/hooks/useUnsavedWarning";

const ALL_ACTIONS = [
  { key: "invite_member", label: "Invite Member" },
  { key: "remove_member", label: "Remove Member" },
  { key: "create_team", label: "Create Team" },
  { key: "delete_team", label: "Delete Team" },
  { key: "add_to_team", label: "Add to Team" },
  { key: "remove_from_team", label: "Remove from Team" },
  { key: "set_repo_access", label: "Set Repo Access" },
  { key: "update_repo", label: "Make Repo Public (non-owner)" },
  { key: "cancel_invitation", label: "Cancel Invitation" },
];

interface PanelUser {
  id: string;
  githubUsername: string;
  name: string | null;
  role: string;
  active: boolean;
  effectiveRole: string;
  isGitHubOrgAdmin: boolean;
  lastLoginAt: string | null;
}

export default function SettingsPage() {
  const { isOwner, isViewer } = useRole();
  const { toast } = useToast();
  const [approvalActions, setApprovalActions] = useState<string[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  useUnsavedWarning(isDirty);
  const [panelUsers, setPanelUsers] = useState<PanelUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reportEnabled, setReportEnabled] = useState(false);
  const [backupEnabled, setBackupEnabled] = useState(false);
  const [backupLastRun, setBackupLastRun] = useState<string | null>(null);
  const [tab, setTab] = useState<"approvals" | "users" | "reports" | "backup">("approvals");

  useEffect(() => {
    async function fetchData() {
      try {
        const [settingsRes, usersRes] = await Promise.all([
          fetch("/api/settings"),
          fetch("/api/panel-users"),
        ]);
        if (settingsRes.ok) {
          const data = await settingsRes.json();
          if (data.report_enabled) {
            setReportEnabled(data.report_enabled === "true");
          }
          if (data.backup_enabled) {
            setBackupEnabled(data.backup_enabled === "true");
          }
          if (data.backup_last_run) {
            setBackupLastRun(data.backup_last_run);
          }
          if (data.approval_required_actions) {
            try {
              setApprovalActions(JSON.parse(data.approval_required_actions));
            } catch {
              setApprovalActions(["remove_member", "delete_team"]);
            }
          } else {
            setApprovalActions(["remove_member", "delete_team"]);
          }
        }
        if (usersRes.ok) {
          setPanelUsers(await usersRes.json());
        }
      } catch {
        setError("Failed to load settings");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  function toggleAction(action: string) {
    setIsDirty(true);
    setApprovalActions((prev) =>
      prev.includes(action)
        ? prev.filter((a) => a !== action)
        : [...prev, action]
    );
  }

  async function handleSave() {
    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: "approval_required_actions",
          value: approvalActions,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to save settings");
        return;
      }
      setIsDirty(false);
      toast("success", "Settings saved");
    } catch {
      setError("Failed to save settings");
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleChange(userId: string, newRole: string) {
    setError(null);
    try {
      const res = await fetch("/api/panel-users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role: newRole }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to update role");
        return;
      }
      setPanelUsers((prev) =>
        prev.map((u) =>
          u.id === userId ? { ...u, role: newRole, effectiveRole: newRole } : u
        )
      );
    } catch {
      setError("Failed to update role");
    }
  }

  async function handleToggleActive(userId: string, active: boolean) {
    setError(null);
    try {
      const res = await fetch("/api/panel-users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, active }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to update status");
        return;
      }
      setPanelUsers((prev) =>
        prev.map((u) => u.id === userId ? { ...u, active } : u)
      );
    } catch {
      setError("Failed to update status");
    }
  }

  if (loading) {
    return <div className="text-warm-500 dark:text-sapphire-200">Loading settings...</div>;
  }

  if (isViewer) {
    return (
      <div className="space-y-6">
        <PageHeader title="Settings" description="Configure approval workflows and manage panel users" />
        <p className="text-warm-500 dark:text-sapphire-200">
          You have viewer access. Settings are managed by organization owners.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Configure approval workflows and manage panel users" />

      <div className="flex gap-1 rounded-lg bg-warm-100/50 dark:bg-sapphire-800/30 p-1 w-fit">
        <button onClick={() => setTab("approvals")} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
          tab === "approvals" ? "bg-white dark:bg-sapphire-700 shadow-sm" : "text-warm-500 dark:text-sapphire-300"
        }`}>Approvals</button>
        {isOwner && (
          <button onClick={() => setTab("users")} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
            tab === "users" ? "bg-white dark:bg-sapphire-700 shadow-sm" : "text-warm-500 dark:text-sapphire-300"
          }`}>Users</button>
        )}
        {isOwner && (
          <button onClick={() => setTab("reports")} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
            tab === "reports" ? "bg-white dark:bg-sapphire-700 shadow-sm" : "text-warm-500 dark:text-sapphire-300"
          }`}>Reports</button>
        )}
        {isOwner && (
          <button onClick={() => setTab("backup")} className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
            tab === "backup" ? "bg-white dark:bg-sapphire-700 shadow-sm" : "text-warm-500 dark:text-sapphire-300"
          }`}>Backup</button>
        )}
      </div>

      {error && <p className="text-sm text-danger-600">{error}</p>}

      {/* Approval Settings */}
      {tab === "approvals" && (
      <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
        <h3 className="mb-4 text-lg font-semibold">
          Actions Requiring Approval
        </h3>
        <p className="mb-4 text-sm text-warm-500 dark:text-sapphire-200">
          Checked actions will go to the approval queue instead of executing
          immediately. Any panel admin can approve or reject.
          {!isOwner && " Only owners can modify these settings."}
        </p>

        <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-700/40 divide-y divide-warm-100 dark:divide-sapphire-700/30 overflow-hidden">
          {ALL_ACTIONS.map((action) => {
            const checked = approvalActions.includes(action.key);
            return (
              <label
                key={action.key}
                className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-warm-50/50 dark:hover:bg-sapphire-800/30 transition-colors"
              >
                <div>
                  <span className="text-sm font-medium">{action.label}</span>
                  <span className="ml-2 text-xs-tight text-warm-400 dark:text-sapphire-300 font-mono">{action.key}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  disabled={!isOwner}
                  onClick={() => toggleAction(action.key)}
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:opacity-50 disabled:cursor-not-allowed ${
                    checked ? "bg-brand-500" : "bg-warm-200 dark:bg-sapphire-700"
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm ring-0 transition-transform duration-200 ${
                      checked ? "translate-x-5" : "translate-x-0.5"
                    } mt-0.5`}
                  />
                </button>
              </label>
            );
          })}
        </div>

        {isOwner && (
          <div className="mt-6">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        )}
      </div>
      )}

      {/* Panel Users — Owner Only */}
      {tab === "users" && isOwner && (
        <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
          <h3 className="mb-4 text-lg font-semibold">Panel Users</h3>
          <p className="mb-4 text-sm text-warm-500 dark:text-sapphire-200">
            Manage panel user roles. GitHub org admins are automatically owners and cannot be changed.
          </p>

          <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">User</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Role</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Last Login</th>
                </tr>
              </thead>
              <tbody>
                {panelUsers.map((user) => (
                  <tr key={user.id} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                    <td className="px-4 py-3">
                      <div>
                        <span className="font-medium">{user.githubUsername}</span>
                        {user.name && (
                          <span className="ml-2 text-warm-500 dark:text-sapphire-200 text-xs">
                            {user.name}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {user.isGitHubOrgAdmin ? (
                        <Badge variant="destructive">Owner (GitHub Admin)</Badge>
                      ) : (
                        <select
                          value={user.role}
                          onChange={(e) => handleRoleChange(user.id, e.target.value)}
                          className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                        >
                          <option value="admin">Admin</option>
                          <option value="viewer">Viewer</option>
                        </select>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={user.active}
                        onClick={() => handleToggleActive(user.id, !user.active)}
                        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 ${
                          user.active ? "bg-success-500" : "bg-warm-200 dark:bg-sapphire-700"
                        }`}
                      >
                        <span className={`pointer-events-none inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                          user.active ? "translate-x-4" : "translate-x-0.5"
                        } mt-0.5`} />
                      </button>
                    </td>
                    <td className="px-4 py-3 text-warm-500 dark:text-sapphire-200 text-xs">
                      {user.lastLoginAt
                        ? new Date(user.lastLoginAt).toLocaleString()
                        : "Never"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {/* Scheduled Reports — Owner Only */}
      {tab === "reports" && isOwner && (
        <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
          <h3 className="mb-4 text-lg font-semibold">Scheduled Reports</h3>
          <p className="mb-4 text-sm text-warm-500 dark:text-sapphire-200">
            Weekly organization health reports delivered via Discord webhook. Reports include new/removed members, permission changes, and pending approvals.
          </p>
          <div className="space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <button
                type="button"
                role="switch"
                aria-checked={reportEnabled}
                onClick={async () => {
                  const newVal = !reportEnabled;
                  setReportEnabled(newVal);
                  setError(null);
                  try {
                    const res = await fetch("/api/settings", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ key: "report_enabled", value: String(newVal) }),
                    });
                    if (!res.ok) { setReportEnabled(!newVal); setError("Failed to update report setting"); }
                  } catch { setReportEnabled(!newVal); setError("Failed to update report setting"); }
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
                  reportEnabled ? "bg-brand-500" : "bg-warm-200 dark:bg-sapphire-700"
                }`}
              >
                <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  reportEnabled ? "translate-x-5" : "translate-x-0.5"
                } mt-0.5`} />
              </button>
              <span className="text-sm font-medium">Enable weekly reports</span>
            </label>
            <p className="text-xs text-warm-400 dark:text-sapphire-300">
              Reports are sent every Monday at 9:00 AM to the notification webhook URL.
            </p>
          </div>
        </div>
      )}
      {/* Backup — Owner Only */}
      {tab === "backup" && isOwner && (
        <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
          <h3 className="mb-4 text-lg font-semibold">Database Backup</h3>
          <p className="mb-4 text-sm text-warm-500 dark:text-sapphire-200">
            Automatic daily backups to S3 (requires <code className="text-xs bg-warm-100 dark:bg-sapphire-800 px-1 py-0.5 rounded">BACKUP_S3_BUCKET</code> env var and IAM instance profile).
          </p>
          <div className="space-y-4">
            <label className="flex items-center gap-3 cursor-pointer">
              <button
                type="button"
                role="switch"
                aria-checked={backupEnabled}
                onClick={async () => {
                  const newVal = !backupEnabled;
                  setBackupEnabled(newVal);
                  setError(null);
                  try {
                    const res = await fetch("/api/settings", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ key: "backup_enabled", value: String(newVal) }),
                    });
                    if (!res.ok) { setBackupEnabled(!newVal); setError("Failed to update backup setting"); }
                  } catch { setBackupEnabled(!newVal); setError("Failed to update backup setting"); }
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors duration-200 ${
                  backupEnabled ? "bg-brand-500" : "bg-warm-200 dark:bg-sapphire-700"
                }`}
              >
                <span className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200 ${
                  backupEnabled ? "translate-x-5" : "translate-x-0.5"
                } mt-0.5`} />
              </button>
              <span className="text-sm font-medium">Enable daily S3 backups</span>
            </label>
            {backupLastRun && (
              <p className="text-xs text-warm-400 dark:text-sapphire-300">
                Last backup: {new Date(backupLastRun).toLocaleString()}
              </p>
            )}
            <p className="text-xs text-warm-400 dark:text-sapphire-300">
              Runs daily at 3:00 AM. Uploads to <code className="bg-warm-100 dark:bg-sapphire-800 px-1 py-0.5 rounded">s3://$BACKUP_S3_BUCKET/backups/</code>
            </p>
            <div className="pt-2 border-t border-warm-200/60 dark:border-sapphire-700/40">
              <p className="text-xs text-warm-500 dark:text-sapphire-200 mb-2">Manual backup:</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => { window.location.href = "/api/backup"; }}
              >
                Download Backup
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
