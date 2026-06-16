"use client";

interface ResponsiveTableProps {
  children: React.ReactNode;
}

export function ResponsiveTable({ children }: ResponsiveTableProps) {
  return (
    <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}
