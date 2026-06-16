"use client";

interface TooltipProps {
  text: string;
  children: React.ReactNode;
}

export function Tooltip({ text, children }: TooltipProps) {
  if (!text) return <>{children}</>;
  return (
    <span className="group relative inline-flex">
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 rounded-md bg-sapphire-900 dark:bg-sapphire-700 px-2 py-1 text-xs-tight text-white max-w-xs break-words opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-50 shadow-lg"
      >
        {text}
      </span>
    </span>
  );
}
