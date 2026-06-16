"use client";

import { useState, useEffect } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  GitBranch, Users, Shield, ScrollText, FolderGit, ClipboardCheck,
  Lock, BarChart3, Download, Bell, Keyboard, Moon, Sun, UserCheck,
  Clock, Database, Search, ArrowRight, CheckCircle2,
} from "lucide-react";

const FEATURES = [
  {
    title: "Organization",
    items: [
      { icon: Users, label: "Member Management", desc: "Invite, remove, bulk operations, activity tracking" },
      { icon: GitBranch, label: "Team Hierarchy", desc: "Parent/child teams, membership, repo access" },
      { icon: FolderGit, label: "Repository Control", desc: "Create, templates, collaborators, branch protection" },
    ],
  },
  {
    title: "Security",
    items: [
      { icon: Shield, label: "2FA Compliance", desc: "Dashboard, enforcement, non-compliant tracking" },
      { icon: UserCheck, label: "Access Reviews", desc: "Periodic certification cycles per member" },
      { icon: Clock, label: "Stale Detection", desc: "Inactive users and dormant repositories" },
    ],
  },
  {
    title: "Workflows",
    items: [
      { icon: ClipboardCheck, label: "Approval Queue", desc: "Configurable approvals with self-review blocking" },
      { icon: ScrollText, label: "Full Audit Trail", desc: "Every action logged, filtered, exportable" },
      { icon: Bell, label: "Discord Notifications", desc: "Real-time alerts with delivery log and retry" },
    ],
  },
];

const TRUST_ITEMS = [
  "RBAC with GitHub API verification",
  "HSTS + CSP + Cross-Origin headers",
  "Origin validation on mutations",
  "IP rate limiting on auth routes",
  "PAT expiry monitoring",
  "Error sanitization + PAT redaction",
  "Session revocation",
  "CSV formula injection protection",
];

const EXTRAS = [
  { icon: BarChart3, label: "Activity Charts" },
  { icon: Download, label: "CSV/JSON Export" },
  { icon: Database, label: "S3 Backups" },
  { icon: Search, label: "Cmd+K Search" },
  { icon: Keyboard, label: "Keyboard Shortcuts" },
  { icon: Moon, label: "Dark Mode" },
];

export default function LandingPage() {
  const [mounted, setMounted] = useState(false);
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("theme");
    if (stored === "light" || stored === "dark") setTheme(stored);
    else setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");

    // Check auth without useSession to avoid ClientFetchError on public page
    fetch("/api/auth/session")
      .then((res) => res.ok ? res.json() : null)
      .then((data) => { if (data?.user) setIsAuthenticated(true); })
      .catch(() => {});

    setMounted(true);
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    localStorage.setItem("theme", next);
  }

  return (
    <div className="min-h-dvh bg-sapphire-800 text-white overflow-hidden">
      <div className="relative">
        {/* Nav */}
        <nav className="flex items-center justify-between px-6 md:px-12 py-5">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-brand-500 flex items-center justify-center">
              <GitBranch className="h-4 w-4 text-sapphire-800" />
            </div>
            <span className="text-sm font-bold tracking-tight">GitPanel</span>
          </div>
          <div className="flex items-center gap-2">
            {mounted && (
              <button
                onClick={toggleTheme}
                className="rounded-lg p-2 text-sapphire-300 hover:text-white hover:bg-sapphire-700/50 transition-colors"
                aria-label="Toggle theme"
                title={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
            )}
            {!mounted ? (
              <div className="h-9 w-24 rounded-lg bg-sapphire-700/50 animate-pulse" />
            ) : isAuthenticated ? (
              <Link href="/dashboard">
                <Button variant="brand" size="sm">
                  Dashboard
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <Button variant="brand" size="sm" onClick={() => signIn("github", { callbackUrl: "/dashboard" })}>
                Sign in with GitHub
              </Button>
            )}
          </div>
        </nav>

        {/* Hero */}
        <section className="px-6 md:px-12 pt-16 pb-20 md:pt-24 md:pb-28 max-w-4xl mx-auto text-center animate-fade-in-up">
          <div className="mx-auto h-16 w-16 rounded-2xl bg-brand-500 flex items-center justify-center mb-6">
            <GitBranch className="h-8 w-8 text-sapphire-800" />
          </div>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight leading-[1.1] mb-4">
            GitHub Org Management,<br />
            <span className="text-brand-400">Simplified</span>
          </h1>
          <p className="text-lg text-sapphire-200 max-w-2xl mx-auto mb-8 text-pretty">
            Self-hosted admin panel for managing members, teams, repos, and access —
            with approval workflows, audit logging, and security compliance built in.
          </p>
          <div className="flex items-center justify-center gap-3">
            {isAuthenticated ? (
              <Link href="/dashboard">
                <Button variant="brand" size="lg">
                  Go to Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <Button variant="brand" size="lg" onClick={() => signIn("github", { callbackUrl: "/dashboard" })}>
                Continue with GitHub
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
          </div>
          <p className="mt-4 text-xs text-sapphire-400">
            <Lock className="h-3 w-3 inline mr-1" />
            Secured with GitHub OAuth · Only authorized members can access
          </p>
        </section>

        {/* Features */}
        <section className="px-6 md:px-12 pb-20 max-w-6xl mx-auto">
          <div className="grid gap-8 md:grid-cols-3">
            {FEATURES.map((group) => (
              <div key={group.title}>
                <h2 className="text-xs font-semibold text-brand-400 uppercase tracking-wider mb-4">{group.title}</h2>
                <div className="space-y-3">
                  {group.items.map((item) => (
                    <div
                      key={item.label}
                      className="rounded-xl border border-sapphire-700/40 bg-sapphire-900/50 p-4 hover:border-sapphire-600/60 transition-colors"
                    >
                      <div className="flex items-center gap-3 mb-1.5">
                        <div className="h-8 w-8 rounded-lg bg-sapphire-700/50 flex items-center justify-center shrink-0">
                          <item.icon className="h-4 w-4 text-brand-400" />
                        </div>
                        <h3 className="text-sm font-semibold">{item.label}</h3>
                      </div>
                      <p className="text-xs text-sapphire-300 leading-relaxed pl-11">{item.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Trust + Extras */}
        <section className="px-6 md:px-12 pb-20 max-w-6xl mx-auto">
          <div className="grid gap-8 md:grid-cols-2">
            {/* Security */}
            <div className="rounded-2xl border border-sapphire-700/40 bg-sapphire-900/30 p-6">
              <h2 className="text-xs font-semibold text-brand-400 uppercase tracking-wider mb-4">Security</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                {TRUST_ITEMS.map((item) => (
                  <div key={item} className="flex items-center gap-2">
                    <CheckCircle2 className="h-3.5 w-3.5 text-success-500 shrink-0" />
                    <span className="text-xs text-sapphire-200">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Also includes */}
            <div className="rounded-2xl border border-sapphire-700/40 bg-sapphire-900/30 p-6">
              <h2 className="text-xs font-semibold text-brand-400 uppercase tracking-wider mb-4">Also includes</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {EXTRAS.map((item) => (
                  <div key={item.label} className="flex items-center gap-2.5 rounded-lg border border-sapphire-700/30 bg-sapphire-800/30 px-3 py-2.5">
                    <item.icon className="h-3.5 w-3.5 text-sapphire-300 shrink-0" />
                    <span className="text-xs text-sapphire-200 font-medium">{item.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="px-6 md:px-12 py-8 border-t border-sapphire-700/30 text-center">
          <p className="text-xs text-sapphire-400">
            Developed at <a href="https://softermii.com" target="_blank" rel="noopener noreferrer" className="text-brand-400 hover:text-brand-300">Softermii</a> by the DevOps team · GitPanel v2.0.0
          </p>
        </footer>
      </div>

    </div>
  );
}
