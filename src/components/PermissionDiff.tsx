"use client";

import { ArrowRight, AlertTriangle } from "lucide-react";

const PERMISSION_LEVELS: Record<string, number> = {
  pull: 1,
  read: 1,
  triage: 2,
  push: 3,
  write: 3,
  maintain: 4,
  admin: 5,
};

interface PermissionDiffProps {
  current: string;
  next: string;
}

export function PermissionDiff({ current, next }: PermissionDiffProps) {
  if (current === next) return null;

  const currentLevel = PERMISSION_LEVELS[current] ?? 0;
  const nextLevel = PERMISSION_LEVELS[next] ?? 0;
  const isEscalation = nextLevel > currentLevel;

  return (
    <div className="flex items-center gap-2 rounded-lg border border-warm-200/60 dark:border-sapphire-700/40 bg-warm-50/50 dark:bg-sapphire-900/50 px-3 py-2 text-sm my-2">
      <span className="line-through text-danger-500 font-medium">{current}</span>
      <ArrowRight className="h-3.5 w-3.5 text-warm-400 shrink-0" />
      <span className="text-success-600 dark:text-success-500 font-medium">{next}</span>
      {isEscalation && (
        <span className="ml-auto flex items-center gap-1 text-xs text-caution-600 dark:text-caution-500">
          <AlertTriangle className="h-3.5 w-3.5" />
          Escalation
        </span>
      )}
    </div>
  );
}
