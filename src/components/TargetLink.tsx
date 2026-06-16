"use client";

import Link from "next/link";
import { parseTarget } from "@/lib/action-labels";

interface TargetLinkProps {
  action: string;
  target: string;
}

export function TargetLink({ action, target }: TargetLinkProps) {
  const parts = parseTarget(action, target);

  return (
    <span>
      {parts.map((part, i) =>
        part.href ? (
          <Link key={i} href={part.href} className="text-link hover:text-link-hover hover:underline">
            {part.label}
          </Link>
        ) : (
          <span key={i}>{part.label}</span>
        )
      )}
    </span>
  );
}
