"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const SHORTCUTS: Record<string, string> = {
  d: "/dashboard",
  m: "/members",
  t: "/teams",
  r: "/repos",
  a: "/approvals",
  s: "/settings",
  n: "/notifications",
  e: "/export",
  i: "/invitations",
  o: "/onboarding",
};

export const SHORTCUT_LIST = Object.entries(SHORTCUTS).map(([key, href]) => ({
  keys: `g ${key}`,
  href,
  label: href.slice(1).charAt(0).toUpperCase() + href.slice(2),
}));

export function KeyboardShortcuts() {
  const router = useRouter();
  const pendingRef = useRef(false);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Ignore when typing in inputs
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "g" && !pendingRef.current) {
        pendingRef.current = true;
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          pendingRef.current = false;
        }, 500);
        return;
      }

      if (pendingRef.current) {
        pendingRef.current = false;
        if (timerRef.current) clearTimeout(timerRef.current);

        const href = SHORTCUTS[e.key];
        if (href) {
          e.preventDefault();
          router.push(href);
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [router]);

  return null;
}
