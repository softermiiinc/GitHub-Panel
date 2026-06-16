"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { MemberTable } from "@/components/MemberTable";
import { PageHeader } from "@/components/PageHeader";
import { useRole } from "@/components/RoleContext";

interface Member {
  login: string;
  avatar_url: string;
  role_name?: string;
}

export default function MembersPage() {
  const { isAdmin } = useRole();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchMembers() {
      try {
        const res = await fetch("/api/members");
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error || "Failed to load members");
          return;
        }
        setMembers(await res.json());
      } catch {
        setError("Failed to load members");
      } finally {
        setLoading(false);
      }
    }
    fetchMembers();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Members" description="Manage organization members and access" />
        <div className="space-y-4">
          <div className="h-10 w-64 rounded-lg bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
          <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Members"
        description="Manage organization members and access"
        actions={isAdmin ? (
          <Link href="/members/invite">
            <Button>Invite Member</Button>
          </Link>
        ) : undefined}
      />
      {error && <p className="text-sm text-danger-600">{error}</p>}
      <MemberTable
        members={members}
        readOnly={!isAdmin}
      />
    </div>
  );
}
