"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/PageHeader";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useRole } from "@/components/RoleContext";
import { ResponsiveTable } from "@/components/ResponsiveTable";
import { Shield, Users, AlertTriangle, Clock, FolderGit } from "lucide-react";
import Link from "next/link";

type Tab = "2fa" | "stale";

interface TwoFAData {
  total: number;
  compliant: number;
  nonCompliant: number;
  compliancePercent: number;
  nonCompliantMembers: { login: string; avatar_url: string }[];
}

interface StaleData {
  staleUsers: { login: string; avatar_url: string; daysSinceLogin: number | null; neverLoggedIn: boolean }[];
  staleRepos: { name: string; visibility: string; daysSincePush: number | null; archived: boolean }[];
  thresholds: { userDays: number; repoDays: number };
  scannedAt: string;
}

export default function SecurityPage() {
  const { isOwner } = useRole();
  const [tab, setTab] = useState<Tab>("2fa");
  const [data, setData] = useState<TwoFAData | null>(null);
  const [staleData, setStaleData] = useState<StaleData | null>(null);
  const [loading, setLoading] = useState(true);
  const [staleLoading, setStaleLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);
  const [userDays, setUserDays] = useState(90);
  const [repoDays, setRepoDays] = useState(180);

  useEffect(() => {
    async function fetch2FA() {
      try {
        const res = await fetch("/api/security/2fa");
        if (res.ok) setData(await res.json());
        else setError("Failed to load 2FA data");
      } catch {
        setError("Failed to load 2FA data");
      } finally {
        setLoading(false);
      }
    }
    fetch2FA();
  }, []);

  async function fetchStale() {
    setStaleLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/security/stale?userDays=${userDays}&repoDays=${repoDays}`);
      if (res.ok) setStaleData(await res.json());
      else setError("Failed to scan for stale access");
    } catch {
      setError("Failed to scan for stale access");
    } finally {
      setStaleLoading(false);
    }
  }

  useEffect(() => {
    if (tab === "stale" && !staleData && !staleLoading) {
      fetchStale();
    }
  }, [tab]);

  async function handleToggle2FA(enable: boolean) {
    setToggling(true);
    setError(null);
    try {
      const res = await fetch("/api/security/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled: enable }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Failed to update 2FA requirement");
        return;
      }
      const refreshRes = await fetch("/api/security/2fa");
      if (refreshRes.ok) setData(await refreshRes.json());
    } catch {
      setError("Failed to update 2FA requirement");
    } finally {
      setToggling(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Security" description="Organization security and compliance" />
        <div className="space-y-4">
          <div className="h-40 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
          <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Security" description="Organization security and compliance" />

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg bg-warm-100/50 dark:bg-sapphire-800/30 p-1 w-fit">
        <button
          onClick={() => setTab("2fa")}
          className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
            tab === "2fa" ? "bg-white dark:bg-sapphire-700 shadow-sm" : "text-warm-500 dark:text-sapphire-300 hover:text-warm-700 dark:hover:text-white"
          }`}
        >
          <Shield className="h-3.5 w-3.5 inline mr-1.5" />
          2FA Compliance
        </button>
        <button
          onClick={() => setTab("stale")}
          className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors ${
            tab === "stale" ? "bg-white dark:bg-sapphire-700 shadow-sm" : "text-warm-500 dark:text-sapphire-300 hover:text-warm-700 dark:hover:text-white"
          }`}
        >
          <Clock className="h-3.5 w-3.5 inline mr-1.5" />
          Stale Access
        </button>
      </div>

      {error && <p className="text-sm text-danger-600">{error}</p>}

      {/* 2FA Tab */}
      {tab === "2fa" && data && (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="h-10 w-10 rounded-lg bg-success-100 dark:bg-success-900/30 flex items-center justify-center">
                  <Shield className="h-5 w-5 text-success-600 dark:text-success-300" />
                </div>
                <div>
                  <p className="text-sm text-warm-500 dark:text-sapphire-200">2FA Compliance</p>
                  <p className="text-3xl font-bold">{data.compliancePercent}%</p>
                </div>
              </div>
              <div className="w-full h-2 rounded-full bg-warm-200 dark:bg-sapphire-700 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    data.compliancePercent >= 90 ? "bg-success-500" : data.compliancePercent >= 70 ? "bg-caution-500" : "bg-danger-500"
                  }`}
                  style={{ width: `${data.compliancePercent}%` }}
                />
              </div>
            </div>

            <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-info-100 dark:bg-info-900/30 flex items-center justify-center">
                  <Users className="h-5 w-5 text-info-600 dark:text-info-300" />
                </div>
                <div>
                  <p className="text-sm text-warm-500 dark:text-sapphire-200">Total Members</p>
                  <p className="text-3xl font-bold">{data.total}</p>
                </div>
              </div>
              <p className="mt-3 text-sm text-warm-500 dark:text-sapphire-300">{data.compliant} with 2FA enabled</p>
            </div>

            <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-danger-100 dark:bg-danger-900/30 flex items-center justify-center">
                  <AlertTriangle className="h-5 w-5 text-danger-600 dark:text-danger-300" />
                </div>
                <div>
                  <p className="text-sm text-warm-500 dark:text-sapphire-200">Without 2FA</p>
                  <p className="text-3xl font-bold">{data.nonCompliant}</p>
                </div>
              </div>
              {isOwner && data.nonCompliant > 0 && (
                <div className="mt-3">
                  <ConfirmDialog
                    title="Enforce 2FA Requirement"
                    description={`WARNING: Enabling 2FA requirement will immediately remove ${data.nonCompliant} member(s) who do not have 2FA enabled. This action cannot be undone.`}
                    onConfirm={() => handleToggle2FA(true)}
                    triggerLabel="Enforce 2FA"
                    destructive
                    loading={toggling}
                  />
                </div>
              )}
            </div>
          </div>

          {data.nonCompliantMembers.length > 0 && (
            <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
              <h3 className="mb-4 text-lg font-semibold flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-danger-500" />
                Members Without 2FA
              </h3>
              <ResponsiveTable>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
                      <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Member</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.nonCompliantMembers.map((m) => (
                      <tr key={m.login} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15">
                        <td className="px-4 py-3">
                          <Link href={`/members/${m.login}`} className="flex items-center gap-3 hover:underline">
                            <Avatar className="h-8 w-8">
                              <AvatarImage src={m.avatar_url} alt={m.login} />
                              <AvatarFallback>{m.login[0]}</AvatarFallback>
                            </Avatar>
                            <span className="font-medium">{m.login}</span>
                          </Link>
                        </td>
                        <td className="px-4 py-3">
                          <Badge className="bg-danger-100 text-danger-700 dark:bg-danger-900/30 dark:text-danger-300">2FA disabled</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </ResponsiveTable>
            </div>
          )}

          {data.nonCompliantMembers.length === 0 && (
            <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-8 text-center">
              <Shield className="h-12 w-12 mx-auto text-success-500 mb-3" />
              <p className="text-lg font-semibold">All members have 2FA enabled</p>
              <p className="text-sm text-warm-500 dark:text-sapphire-200 mt-1">Your organization is fully compliant.</p>
            </div>
          )}
        </>
      )}

      {/* Stale Access Tab */}
      {tab === "stale" && (
        <>
          <div className="flex items-end gap-4">
            <div>
              <label className="block text-xs font-medium text-warm-500 dark:text-sapphire-300 mb-1">No panel login (days)</label>
              <input
                type="number"
                value={userDays}
                onChange={(e) => setUserDays(Number(e.target.value))}
                className="w-24 rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-warm-500 dark:text-sapphire-300 mb-1">Repo inactive days</label>
              <input
                type="number"
                value={repoDays}
                onChange={(e) => setRepoDays(Number(e.target.value))}
                className="w-24 rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
              />
            </div>
            <Button onClick={fetchStale} disabled={staleLoading} size="sm">
              {staleLoading ? "Scanning..." : "Scan"}
            </Button>
            {staleData && (
              <span className="text-xs text-warm-400 dark:text-sapphire-300">
                Last scanned: {new Date(staleData.scannedAt).toLocaleString()}
              </span>
            )}
          </div>

          {staleLoading && !staleData && (
            <div className="text-warm-500 dark:text-sapphire-200">Scanning for stale access...</div>
          )}

          {staleData && (
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Stale Users */}
              <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
                <h3 className="mb-4 text-lg font-semibold flex items-center gap-2">
                  <Users className="h-5 w-5 text-caution-500" />
                  Stale Users
                  <Badge variant="secondary">{staleData.staleUsers.length}</Badge>
                </h3>
                {staleData.staleUsers.length === 0 ? (
                  <p className="text-sm text-warm-500 dark:text-sapphire-200">No stale users found.</p>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {staleData.staleUsers.map((u) => (
                      <Link key={u.login} href={`/members/${u.login}`} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-warm-50 dark:hover:bg-sapphire-800/30">
                        <Avatar className="h-7 w-7">
                          <AvatarImage src={u.avatar_url} alt={u.login} />
                          <AvatarFallback>{u.login[0]}</AvatarFallback>
                        </Avatar>
                        <span className="flex-1 text-sm font-medium">{u.login}</span>
                        <span className="text-xs text-warm-400 dark:text-sapphire-300">
                          {u.neverLoggedIn ? "Never logged in" : u.daysSinceLogin ? `${u.daysSinceLogin}d since login` : "Unknown"}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              {/* Stale Repos */}
              <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
                <h3 className="mb-4 text-lg font-semibold flex items-center gap-2">
                  <FolderGit className="h-5 w-5 text-caution-500" />
                  Stale Repos
                  <Badge variant="secondary">{staleData.staleRepos.length}</Badge>
                </h3>
                {staleData.staleRepos.length === 0 ? (
                  <p className="text-sm text-warm-500 dark:text-sapphire-200">No stale repos found.</p>
                ) : (
                  <div className="space-y-2 max-h-80 overflow-y-auto">
                    {staleData.staleRepos.map((r) => (
                      <Link key={r.name} href={`/repos/${r.name}`} className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-warm-50 dark:hover:bg-sapphire-800/30">
                        <FolderGit className="h-4 w-4 text-warm-400 shrink-0" />
                        <span className="flex-1 text-sm font-medium truncate">{r.name}</span>
                        <div className="flex items-center gap-2 shrink-0">
                          {r.archived && <Badge variant="outline" className="text-2xs">archived</Badge>}
                          <Badge variant="secondary" className="text-2xs">{r.visibility}</Badge>
                          <span className="text-xs text-warm-400 dark:text-sapphire-300">
                            {r.daysSincePush ? `${r.daysSincePush}d` : "Never"}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
