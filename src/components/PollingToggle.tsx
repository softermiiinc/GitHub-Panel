"use client";

import { useState, useEffect } from "react";
import { RefreshCw } from "lucide-react";

interface PollingToggleProps {
  refreshing?: boolean;
  lastUpdated?: Date | null;
  onRefresh?: () => void;
}

export function PollingToggle({ refreshing, lastUpdated, onRefresh }: PollingToggleProps) {
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    setEnabled(localStorage.getItem("polling_enabled") === "true");
  }, []);

  function toggle() {
    const newVal = !enabled;
    setEnabled(newVal);
    localStorage.setItem("polling_enabled", String(newVal));
    // Reload to apply polling
    if (newVal) window.location.reload();
  }

  return (
    <div className="flex items-center gap-2 text-xs text-warm-400 dark:text-sapphire-300">
      {refreshing && (
        <RefreshCw className="h-3 w-3 animate-spin text-brand-500" />
      )}
      {lastUpdated && !refreshing && (
        <span>Updated {lastUpdated.toLocaleTimeString()}</span>
      )}
      {onRefresh && (
        <button onClick={onRefresh} className="hover:text-brand-500" title="Refresh now">
          <RefreshCw className="h-3 w-3" />
        </button>
      )}
      <button
        onClick={toggle}
        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-2xs font-medium border transition-colors ${
          enabled
            ? "border-brand-500/40 bg-brand-50 text-brand-600 dark:bg-brand-900/20 dark:text-brand-400 dark:border-brand-500/30"
            : "border-warm-200 dark:border-sapphire-700 hover:border-warm-300 dark:hover:border-sapphire-600"
        }`}
        title={enabled ? "Disable auto-refresh" : "Enable auto-refresh (30s)"}
      >
        Auto {enabled ? "ON" : "OFF"}
      </button>
    </div>
  );
}
