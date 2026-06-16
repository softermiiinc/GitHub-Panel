"use client";

import { useEffect, useState, useCallback } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { AuditLogTable } from "@/components/AuditLogTable";
import { DashboardCustomizer, useWidgetVisibility } from "@/components/DashboardCustomizer";
import { PollingToggle } from "@/components/PollingToggle";

const ActivityCharts = dynamic(
  () => import("@/components/ActivityCharts").then((mod) => ({ default: mod.ActivityCharts })),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
        <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
      </div>
    ),
  }
);
import {
  Users,
  GitBranch,
  FolderGit,
  ClipboardCheck,
  Gauge,
  Activity,
  Shield,
} from "lucide-react";

interface PatHealth {
  valid: boolean;
  daysUntilExpiry: number | null;
  expiresAt: string | null;
  warningLevel: "ok" | "warning" | "critical" | "expired" | "unknown";
}

interface DashboardData {
  rateLimit: { limit: number; remaining: number; reset: string } | null;
  org: { name: string; plan: string; twoFactorRequired: boolean } | null;
  recentLogins: { githubUsername: string; lastLoginAt: string }[];
  actionsToday: number;
  topUsersThisWeek: { username: string; actions: number }[];
  currentUser: { role: string; username: string };
  patHealth: PatHealth | null;
}

export default function DashboardPage() {
  const [stats, setStats] = useState({
    members: 0,
    collaborators: 0,
    teams: 0,
    repos: 0,
    pendingApprovals: 0,
  });
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { isVisible, toggle, visible } = useWidgetVisibility();

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [membersRes, collabRes, teamsRes, reposRes, approvalsRes, dashRes] =
        await Promise.all([
          fetch("/api/members"),
          fetch("/api/collaborators"),
          fetch("/api/teams"),
          fetch("/api/repos"),
          fetch("/api/approvals?status=pending"),
          fetch("/api/dashboard"),
        ]);

      if (!membersRes.ok || !teamsRes.ok || !reposRes.ok) {
        setError("Could not load organization data. The GitHub API may be temporarily unavailable.");
        return;
      }

      const members = await membersRes.json();
      const collaborators = collabRes.ok ? await collabRes.json() : [];
      const teams = await teamsRes.json();
      const repos = await reposRes.json();
      const approvals = approvalsRes.ok ? await approvalsRes.json() : [];

      setStats({
        members: members.length,
        collaborators: collaborators.length,
        teams: teams.length,
        repos: repos.length,
        pendingApprovals: approvals.length,
      });

      if (dashRes.ok) setDashboard(await dashRes.json());
    } catch {
      setError("Could not load organization data. The GitHub API may be temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const totalPeople = stats.members + stats.collaborators;

  const statCards = [
    {
      label: "People",
      value: totalPeople,
      sub: `${stats.members} members · ${stats.collaborators} collaborators`,
      icon: Users,
      href: "/members",
      color: "text-info-500 bg-info-50 dark:bg-info-950",
    },
    { label: "Teams", value: stats.teams, icon: GitBranch, href: "/teams", color: "text-violet-500 bg-violet-50 dark:bg-violet-950" },
    { label: "Repos", value: stats.repos, icon: FolderGit, href: "/repos", color: "text-caution-500 bg-caution-50 dark:bg-caution-950" },
    { label: "Pending Approvals", value: stats.pendingApprovals, sub: stats.pendingApprovals > 0 ? "Requires attention" : "All clear", icon: ClipboardCheck, href: "/approvals", color: "text-danger-500 bg-danger-50 dark:bg-danger-950" },
  ];

  const ratePct = dashboard?.rateLimit
    ? Math.round((dashboard.rateLimit.remaining / dashboard.rateLimit.limit) * 100)
    : null;

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Dashboard</h2>
        <div className="flex items-center gap-3">
          <PollingToggle />
          <DashboardCustomizer visible={visible} onToggle={toggle} />
          {dashboard?.currentUser && (
            <Badge
              variant={
                dashboard.currentUser.role === "owner"
                  ? "destructive"
                  : dashboard.currentUser.role === "admin"
                    ? "default"
                    : "secondary"
              }
            >
              {dashboard.currentUser.role} — {dashboard.currentUser.username}
            </Badge>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-danger-200 dark:border-danger-900 bg-danger-50 dark:bg-danger-950 px-4 py-3 text-sm text-danger-700 dark:text-danger-500">
          <span className="flex-1">{error}</span>
          <button
            onClick={fetchAll}
            className="shrink-0 rounded-lg bg-danger-500 text-white px-3 py-1.5 text-xs font-medium hover:bg-danger-600 transition-colors"
          >
            Retry
          </button>
        </div>
      )}

      {/* PAT Expiry Warning */}
      {dashboard?.patHealth && dashboard.patHealth.warningLevel !== "ok" && dashboard.patHealth.warningLevel !== "unknown" && (
        <div className={`rounded-xl border px-4 py-3 text-sm flex items-center gap-3 ${
          dashboard.patHealth.warningLevel === "expired"
            ? "border-danger-300 dark:border-danger-800 bg-danger-50 dark:bg-danger-950/30 text-danger-700 dark:text-danger-300"
            : dashboard.patHealth.warningLevel === "critical"
            ? "border-danger-200 dark:border-danger-900 bg-danger-50/50 dark:bg-danger-950/20 text-danger-600 dark:text-danger-300"
            : "border-caution-200 dark:border-caution-900 bg-caution-50/50 dark:bg-caution-950/20 text-caution-700 dark:text-caution-300"
        }`}>
          <Shield className="h-4 w-4 shrink-0" />
          <span>
            {dashboard.patHealth.warningLevel === "expired"
              ? "GitHub PAT has expired. Panel actions will fail until renewed."
              : `GitHub PAT expires in ${dashboard.patHealth.daysUntilExpiry} day(s). Renew it to avoid disruption.`}
          </span>
        </div>
      )}

      {/* Stat Cards */}
      {isVisible("stats") && <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => (
          <Link key={card.label} href={card.href}>
            <Card className="transition-colors hover:border-warm-400 dark:hover:border-sapphire-500">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{card.label}</CardTitle>
                <div className={cn("rounded-lg p-2", card.color)}>
                  <card.icon className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="flex items-end justify-between">
                  <div className="text-3xl font-bold tabular-nums">
                    {loading ? (
                      <div className="h-8 w-12 rounded bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
                    ) : card.value}
                  </div>
                  {"sub" in card && card.sub && !loading && (
                    <span className="text-2xs text-warm-400 dark:text-sapphire-300 text-right leading-tight whitespace-pre-line">{card.sub.replace(" · ", "\n")}</span>
                  )}
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>}

      {/* Insights Row */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* Rate Limit */}
        {isVisible("rateLimit") && <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">GitHub API Rate Limit</CardTitle>
            <Gauge className="h-4 w-4 text-warm-500 dark:text-sapphire-200" />
          </CardHeader>
          <CardContent>
            {dashboard?.rateLimit ? (
              <div>
                <div className="text-2xl font-bold tabular-nums">{dashboard.rateLimit.remaining.toLocaleString()}</div>
                <p className="text-xs text-warm-500 dark:text-sapphire-200">
                  of {dashboard.rateLimit.limit.toLocaleString()} remaining ({ratePct}%)
                </p>
                <div className="mt-2 h-2 rounded-full bg-warm-200 dark:bg-sapphire-700">
                  <div
                    className={`h-2 rounded-full ${
                      ratePct! > 50 ? "bg-success-500" : ratePct! > 20 ? "bg-caution-500" : "bg-danger-500"
                    }`}
                    style={{ width: `${ratePct}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-warm-400 dark:text-sapphire-300">
                  Resets {new Date(dashboard.rateLimit.reset).toLocaleTimeString()}
                </p>
              </div>
            ) : (
              <div className="h-12 rounded bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
            )}
          </CardContent>
        </Card>}

        {/* Activity Today */}
        {isVisible("activity") && <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Activity Today</CardTitle>
            <Activity className="h-4 w-4 text-warm-500 dark:text-sapphire-200" />
          </CardHeader>
          <CardContent>
            {dashboard ? (
              <div>
                <div className="text-2xl font-bold tabular-nums">{dashboard.actionsToday}</div>
                <p className="text-xs text-warm-500 dark:text-sapphire-200">actions performed today</p>
                {dashboard.topUsersThisWeek.length > 0 && (
                  <div className="mt-3 space-y-1">
                    <p className="text-xs font-medium text-warm-500 dark:text-sapphire-200">Top users this week</p>
                    {dashboard.topUsersThisWeek.map((u) => (
                      <div key={u.username} className="flex items-center justify-between text-xs">
                        <Link href={`/members/${u.username}`} className="text-link hover:text-link-hover hover:underline">
                          {u.username}
                        </Link>
                        <span className="text-warm-500 dark:text-sapphire-200">{u.actions} actions</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="h-12 rounded bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
            )}
          </CardContent>
        </Card>}

        {/* Org Info + Recent Logins */}
        {isVisible("org") && <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Organization</CardTitle>
            <Shield className="h-4 w-4 text-warm-500 dark:text-sapphire-200" />
          </CardHeader>
          <CardContent>
            {dashboard?.org ? (
              <div className="space-y-3">
                <div>
                  <div className="text-lg font-bold">{dashboard.org.name}</div>
                  <div className="flex gap-2 mt-1">
                    <Badge variant="secondary" className="text-xs">{dashboard.org.plan}</Badge>
                    {dashboard.org.twoFactorRequired && (
                      <Badge variant="success" className="text-xs">2FA required</Badge>
                    )}
                  </div>
                </div>
                {dashboard.recentLogins.length > 0 && (
                  <div>
                    <p className="text-xs font-medium text-warm-500 dark:text-sapphire-200 mb-1">Recent logins</p>
                    {dashboard.recentLogins.slice(0, 3).map((login) => (
                      <div key={login.githubUsername} className="flex items-center justify-between text-xs">
                        <span>{login.githubUsername}</span>
                        <span className="text-warm-400 dark:text-sapphire-300">
                          {new Date(login.lastLoginAt).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="h-12 rounded bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
            )}
          </CardContent>
        </Card>}
      </div>

      {/* Activity Charts */}
      {isVisible("charts") && <ActivityCharts />}

      {/* Recent Activity */}
      {isVisible("audit") && <div>
        <h3 className="mb-4 text-lg font-semibold">Recent Activity</h3>
        <AuditLogTable limit={10} />
      </div>}
    </div>
  );
}
