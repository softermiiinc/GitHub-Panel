"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  Users,
  GitBranch,
  FolderGit,
  Mail,
  ClipboardCheck,
  ScrollText,
  Settings,
  Info,
  Layers,
  UserPlus,
  UserMinus,
  Bell,
  Shield,
  UserCog,
  UserCheck,
  Camera,
  Download,
  LogOut,
  Menu,
  X,
  Wallet,
} from "lucide-react";
import { signOut } from "next-auth/react";
import { useRole } from "@/components/RoleContext";
import { ThemeToggle } from "@/components/ThemeToggle";

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  badge?: boolean;
  requires?: "billing";
}

interface NavGroup {
  label?: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    label: "Organization",
    items: [
      { href: "/members", label: "Members", icon: Users },
      { href: "/teams", label: "Teams", icon: GitBranch },
      { href: "/repos", label: "Repos", icon: FolderGit },
      { href: "/invitations", label: "Invitations", icon: Mail },
      { href: "/collaborators", label: "Collaborators", icon: UserCog },
      { href: "/security", label: "Security", icon: Shield },
      { href: "/billing", label: "Billing", icon: Wallet, requires: "billing" },
    ],
  },
  {
    label: "Workflows",
    items: [
      { href: "/approvals", label: "Approvals", icon: ClipboardCheck, badge: true },
      { href: "/onboarding", label: "Onboarding", icon: UserPlus },
      { href: "/offboarding", label: "Offboarding", icon: UserMinus },
      { href: "/bulk-actions", label: "Bulk Actions", icon: Layers },
      { href: "/access-reviews", label: "Access Reviews", icon: UserCheck },
    ],
  },
  {
    label: "Reports",
    items: [
      { href: "/audit", label: "Audit Log", icon: ScrollText },
      { href: "/export", label: "Export", icon: Download },
      { href: "/snapshots", label: "Snapshots", icon: Camera },
    ],
  },
  {
    label: "System",
    items: [
      { href: "/notifications", label: "Notifications", icon: Bell },
      { href: "/settings", label: "Settings", icon: Settings },
      { href: "/about", label: "About", icon: Info },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { role, canViewBilling } = useRole();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingError, setPendingError] = useState(false);
  const [username, setUsername] = useState<string | null>(null);
  const activeRef = useRef<HTMLAnchorElement>(null);

  const fetchPending = useCallback(async () => {
    try {
      const res = await fetch("/api/approvals?status=pending");
      if (res.ok) {
        const data = await res.json();
        setPendingCount(data.length);
        setPendingError(false);
      } else {
        setPendingError(true);
      }
    } catch {
      setPendingError(true);
    }
  }, []);

  useEffect(() => {
    fetchPending();
    const interval = setInterval(fetchPending, 30000); // refresh every 30s
    return () => clearInterval(interval);
  }, [fetchPending]);

  useEffect(() => {
    fetch("/api/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (data?.githubUsername) setUsername(data.githubUsername); })
      .catch(() => {});
  }, []);

  // Scroll active nav item into view
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [pathname]);

  // Close mobile menu on navigation
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const sidebarContent = (
    <>
      <div className="flex h-14 items-center justify-between px-5">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-lg bg-brand-500 flex items-center justify-center">
            <GitBranch className="h-4 w-4 text-sapphire-800" />
          </div>
          <h1 className="text-sm font-bold tracking-tight text-white">GitPanel</h1>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="md:hidden text-sapphire-400 hover:text-white"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-4">
        {navGroups.map((group, gi) => (
          <div key={gi}>
            {group.label && (
              <p className="px-3 mb-1 text-2xs font-semibold text-sapphire-400 uppercase tracking-wider">
                {group.label}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items
                .filter((item) => item.requires !== "billing" || canViewBilling)
                .map((item) => {
                const isActive =
                  pathname === item.href ||
                  pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    ref={isActive ? activeRef : null}
                    className={cn(
                      "relative flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm-tight font-medium transition-all",
                      isActive
                        ? "bg-sapphire-700/50 text-white"
                        : "text-sapphire-300 hover:bg-sapphire-700/30 hover:text-white"
                    )}
                  >
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-4 rounded-r-full bg-brand-500" />
                    )}
                    <item.icon className="h-4 w-4 shrink-0" />
                    {item.label}
                    {item.badge && pendingError && (
                      <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-sapphire-600 px-1.5 text-2xs font-bold text-sapphire-300" title="Could not load approval count">
                        ?
                      </span>
                    )}
                    {item.badge && !pendingError && pendingCount > 0 && (
                      <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-500 px-1.5 text-2xs font-bold text-white">
                        {pendingCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="border-t border-sapphire-700/40 p-3 space-y-1">
        <div className="flex items-center gap-2 px-3 py-1.5 min-w-0">
          {username && (
            <Image
              src={`https://avatars.githubusercontent.com/${username}`}
              alt={username}
              width={28}
              height={28}
              className="h-7 w-7 rounded-full"
            />
          )}
          <span className={cn(
            "inline-flex items-center rounded-full px-2 py-0.5 text-2xs font-semibold",
            role === "owner" ? "bg-brand-500 text-sapphire-800" : role === "admin" ? "bg-sapphire-600 text-white" : "bg-sapphire-700 text-sapphire-300"
          )}>
            {role}
          </span>
          {username && (
            <span className="text-xs-snug text-sapphire-300 truncate">{username}</span>
          )}
        </div>
        <ThemeToggle />
        <button
          onClick={() => signOut({ callbackUrl: "/" })}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm-tight font-medium text-sapphire-400 hover:bg-sapphire-700/30 hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile hamburger */}
      <button
        onClick={() => setMobileOpen(true)}
        className="fixed top-4 left-4 z-40 md:hidden rounded-lg bg-sapphire-800 p-2 shadow-lg"
        aria-label="Open navigation"
      >
        <Menu className="h-4 w-4 text-white" />
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-sapphire-950/60 backdrop-blur-sm md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-60 flex-col bg-sapphire-800 transition-transform md:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Desktop sidebar */}
      <aside className="hidden md:flex h-dvh w-60 flex-col bg-sapphire-800">
        {sidebarContent}
      </aside>
    </>
  );
}
