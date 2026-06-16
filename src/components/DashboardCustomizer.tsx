"use client";

import { useState, useEffect, useRef } from "react";
import { Settings2 } from "lucide-react";

export const ALL_WIDGETS = [
  { key: "stats", label: "Stat Cards" },
  { key: "rateLimit", label: "API Rate Limit" },
  { key: "activity", label: "Activity Today" },
  { key: "org", label: "Organization Info" },
  { key: "charts", label: "Activity Charts" },
  { key: "audit", label: "Recent Audit Log" },
];

export function useWidgetVisibility() {
  const [visible, setVisible] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const stored = localStorage.getItem("dashboard_widgets");
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });

  function isVisible(key: string): boolean {
    return visible[key] !== false; // default visible
  }

  function toggle(key: string) {
    setVisible((prev) => {
      const next = { ...prev, [key]: prev[key] === false ? true : false };
      localStorage.setItem("dashboard_widgets", JSON.stringify(next));
      return next;
    });
  }

  return { isVisible, toggle, visible };
}

export function DashboardCustomizer({
  visible,
  onToggle,
}: {
  visible: Record<string, boolean>;
  onToggle: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label="Customize dashboard widgets"
        className="inline-flex items-center gap-1.5 rounded-lg border border-warm-200/60 dark:border-sapphire-700/60 px-2.5 py-1.5 text-xs text-warm-500 dark:text-sapphire-300 hover:bg-warm-50 dark:hover:bg-sapphire-800/30"
      >
        <Settings2 className="h-3.5 w-3.5" />
        Customize
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 z-30 w-56 rounded-lg border border-warm-200/60 dark:border-sapphire-700/60 bg-white dark:bg-sapphire-950 shadow-lg p-2">
          <p className="px-2 py-1 text-2xs font-medium text-warm-400 uppercase tracking-wider">Show/Hide Widgets</p>
          {ALL_WIDGETS.map((w) => (
            <label key={w.key} className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-warm-50 dark:hover:bg-sapphire-800/30 cursor-pointer">
              <input
                type="checkbox"
                checked={visible[w.key] !== false}
                onChange={() => onToggle(w.key)}
              />
              <span className="text-sm">{w.label}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
