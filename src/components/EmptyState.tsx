"use client";

import { type LucideIcon, Inbox } from "lucide-react";

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <div className="mb-4 rounded-2xl bg-warm-100 dark:bg-sapphire-800 p-4">
        <Icon className="h-6 w-6 text-warm-400 dark:text-sapphire-300" />
      </div>
      <p className="text-sm font-medium text-warm-500 dark:text-sapphire-200">{title}</p>
      {description && (
        <p className="mt-1 text-xs text-warm-400 dark:text-sapphire-300">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
