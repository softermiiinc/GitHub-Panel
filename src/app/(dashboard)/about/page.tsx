"use client";

import { Badge } from "@/components/ui/badge";
import { useRole } from "@/components/RoleContext";
import {
  GitBranch, Shield, Users, Lock, Bell, Moon, ClipboardCheck, ScrollText,
  Search, UserPlus, UserMinus, Layers, Download, Camera, BarChart3, Zap,
  Check, UserCheck, UserCog, FolderGit, Keyboard, RefreshCw, Settings2,
  Database, ShieldCheck, Clock, GitPullRequest,
} from "lucide-react";

const VERSION = "2.0.0";

const features = [
  { icon: Users, label: "Members", desc: "Invite, remove, activity, access map", color: "text-info-500 bg-info-500/10" },
  { icon: GitBranch, label: "Teams", desc: "CRUD, hierarchy, parent/child", color: "text-violet-500 bg-violet-500/10" },
  { icon: FolderGit, label: "Repos", desc: "Create, templates, settings, archive", color: "text-caution-500 bg-caution-500/10" },
  { icon: Lock, label: "Branch Protection", desc: "Rules per branch per repo", color: "text-orange-500 bg-orange-500/10" },
  { icon: ClipboardCheck, label: "Approvals", desc: "Configurable approval queue", color: "text-danger-500 bg-danger-500/10" },
  { icon: UserPlus, label: "Onboarding", desc: "Template-based workflows", color: "text-success-500 bg-success-500/10" },
  { icon: UserMinus, label: "Offboarding", desc: "One-click full removal", color: "text-danger-500 bg-danger-500/10" },
  { icon: UserCheck, label: "Access Reviews", desc: "Periodic access certification", color: "text-indigo-500 bg-indigo-500/10" },
  { icon: Layers, label: "Bulk Actions", desc: "Multi-select operations", color: "text-cyan-500 bg-cyan-500/10" },
  { icon: UserCog, label: "Collaborators", desc: "Org-wide outside collaborators", color: "text-pink-500 bg-pink-500/10" },
  { icon: ShieldCheck, label: "2FA Dashboard", desc: "Compliance tracking & enforcement", color: "text-success-500 bg-success-500/10" },
  { icon: Clock, label: "Stale Access", desc: "Inactive users & repos detection", color: "text-caution-500 bg-caution-500/10" },
  { icon: ScrollText, label: "Audit Log", desc: "Every action tracked & filtered", color: "text-indigo-500 bg-indigo-500/10" },
  { icon: BarChart3, label: "Activity Graphs", desc: "14-day trends + breakdown", color: "text-pink-500 bg-pink-500/10" },
  { icon: Download, label: "Export", desc: "CSV/JSON, 6 report types", color: "text-teal-500 bg-teal-500/10" },
  { icon: Camera, label: "Snapshots", desc: "Save & diff org state", color: "text-purple-500 bg-purple-500/10" },
  { icon: Bell, label: "Notifications", desc: "Discord webhooks with retry", color: "text-fuchsia-500 bg-fuchsia-500/10" },
  { icon: Zap, label: "Scheduled Reports", desc: "Weekly Discord org summary", color: "text-caution-500 bg-caution-500/10" },
  { icon: Database, label: "S3 Backups", desc: "Daily automated DB backups", color: "text-sky-500 bg-sky-500/10" },
  { icon: Shield, label: "RBAC", desc: "Owner/Admin/Viewer roles", color: "text-danger-500 bg-danger-500/10" },
  { icon: GitPullRequest, label: "Permission Diff", desc: "Before/after on changes", color: "text-orange-500 bg-orange-500/10" },
  { icon: Search, label: "Cmd+K Search", desc: "Instant global search", color: "text-sky-500 bg-sky-500/10" },
  { icon: Keyboard, label: "Keyboard Shortcuts", desc: "g+m, g+t, g+r chord nav", color: "text-warm-500 bg-warm-500/10" },
  { icon: RefreshCw, label: "Auto-Refresh", desc: "Opt-in polling (30s)", color: "text-teal-500 bg-teal-500/10" },
  { icon: Settings2, label: "Widget Customize", desc: "Show/hide dashboard cards", color: "text-slate-500 bg-slate-500/10" },
  { icon: Moon, label: "Dark Mode", desc: "System-aware toggle", color: "text-slate-500 bg-slate-500/10" },
];

const security = [
  "GitHub API owner verification",
  "RBAC on all API routes",
  "60 req/min rate limit",
  "Error sanitization",
  "Session revocation",
  "Self-approval blocking",
  "Permission diff confirmation",
  "Branch protection safety rails",
  "SSM + tmpfs secrets",
  "Full audit trail",
  "PAT redaction in errors",
  "2FA compliance enforcement",
];

const tech = [
  "Next.js 16", "TypeScript", "Tailwind v4", "Prisma", "SQLite",
  "NextAuth v5", "Octokit", "Recharts", "node-cron", "@aws-sdk/client-s3",
  "Vitest", "Docker", "Terraform",
];

export default function AboutPage() {
  const { orgLogin } = useRole();
  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="rounded-2xl border border-warm-200/60 dark:border-sapphire-800/60 bg-gradient-to-br from-warm-50 to-white dark:from-sapphire-900 dark:to-sapphire-900/50 p-5">
        <div className="flex items-center gap-4">
          <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-sapphire-900 to-sapphire-700 dark:from-white dark:to-warm-200 flex items-center justify-center shrink-0 shadow-lg">
            <GitBranch className="h-6 w-6 text-white dark:text-sapphire-900" />
          </div>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold tracking-tight">GitPanel</h1>
              <Badge variant="outline">v{VERSION}</Badge>
            </div>
            <p className="text-sm text-warm-500 dark:text-sapphire-200">Self-hosted GitHub organization management panel</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-1 mt-4 pt-3 border-t border-warm-200/40 dark:border-sapphire-800/40 text-sm-tight">
          <span><span className="text-warm-400">Org:</span> <strong>{orgLogin}</strong></span>
          <span><span className="text-warm-400">License:</span> <strong>Proprietary</strong></span>
          <span><span className="text-warm-400">By:</span> <strong>DevOps Team</strong></span>
          <span><span className="text-warm-400">Shortcuts:</span> <kbd className="mx-1 rounded border border-warm-300 dark:border-sapphire-600 px-1 py-0.5 text-2xs font-mono">⌘K</kbd> search · <kbd className="mx-1 rounded border border-warm-300 dark:border-sapphire-600 px-1 py-0.5 text-2xs font-mono">g+key</kbd> navigate</span>
        </div>
      </div>

      {/* Features */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <h2 className="text-xs font-semibold text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Features</h2>
          <Badge variant="secondary" className="text-2xs">{features.length}</Badge>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {features.map((f) => (
            <div
              key={f.label}
              className="flex items-center gap-3 rounded-xl border border-warm-200/40 dark:border-sapphire-800/40 px-3 py-2.5 hover:border-warm-300 dark:hover:border-sapphire-700 transition-colors"
            >
              <div className={`rounded-lg p-1.5 shrink-0 ${f.color}`}>
                <f.icon className="h-3.5 w-3.5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm-tight font-medium leading-tight truncate">{f.label}</p>
                <p className="text-2xs text-warm-400 dark:text-sapphire-300 leading-tight truncate">{f.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tech + Security */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4">
          <h2 className="text-xs font-semibold text-warm-400 dark:text-sapphire-300 uppercase tracking-wider mb-3">Tech Stack</h2>
          <div className="flex flex-wrap gap-1.5">
            {tech.map((t) => (
              <Badge key={t} variant="secondary" className="text-xs-tight font-normal">{t}</Badge>
            ))}
          </div>
        </div>
        <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4">
          <h2 className="text-xs font-semibold text-warm-400 dark:text-sapphire-300 uppercase tracking-wider mb-3">Security</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5">
            {security.map((s, i) => (
              <div key={i} className="flex items-center gap-1.5">
                <Check className="h-3 w-3 text-success-500 shrink-0" />
                <span className="text-xs-tight text-warm-500 dark:text-sapphire-200 truncate">{s}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Cron Jobs */}
      <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-4">
        <h2 className="text-xs font-semibold text-warm-400 dark:text-sapphire-300 uppercase tracking-wider mb-3">Background Jobs</h2>
        <div className="space-y-2 text-sm">
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="text-2xs font-mono w-24 justify-center">Mon 9:00 AM</Badge>
            <span className="text-warm-600 dark:text-sapphire-200">Weekly org health report to Discord</span>
            <Badge variant="outline" className="text-2xs">opt-in</Badge>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="secondary" className="text-2xs font-mono w-24 justify-center">Daily 3:00 AM</Badge>
            <span className="text-warm-600 dark:text-sapphire-200">SQLite backup to S3</span>
            <Badge variant="outline" className="text-2xs">opt-in</Badge>
          </div>
        </div>
      </div>

      {/* Footer */}
      <p className="text-xs-tight text-warm-400 dark:text-sapphire-300">
        © {new Date().getFullYear()} Softermii · Open source under the MIT License
      </p>
    </div>
  );
}
