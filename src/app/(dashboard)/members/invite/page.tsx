"use client";

import Link from "next/link";
import { InviteForm } from "@/components/InviteForm";
import { Button } from "@/components/ui/button";
import { useRole } from "@/components/RoleContext";
import { Info } from "lucide-react";

export default function InviteMemberPage() {
  const { isAdmin } = useRole();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/members">
          <Button variant="ghost" size="sm">
            &larr; Back
          </Button>
        </Link>
        <h2 className="text-2xl font-bold tracking-tight">Invite Member</h2>
      </div>
      {isAdmin ? (
        <>
          <div className="flex items-start gap-3 rounded-xl border border-info-200/60 dark:border-info-800/40 bg-info-50/50 dark:bg-info-950/20 px-4 py-3">
            <Info className="h-4 w-4 text-info-500 mt-0.5 shrink-0" />
            <p className="text-sm-tight text-info-700 dark:text-info-300 leading-relaxed">
              Enter one or more GitHub usernames — separated by commas or one per line.
              Each will be invited individually and you&apos;ll see the result per username.
            </p>
          </div>
          <InviteForm />
        </>
      ) : (
        <p className="text-warm-500 dark:text-sapphire-200">
          You need admin access to invite members.
        </p>
      )}
    </div>
  );
}
