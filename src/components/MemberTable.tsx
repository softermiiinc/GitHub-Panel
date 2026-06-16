"use client";

import { useState } from "react";
import Link from "next/link";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Pagination, usePagination } from "@/components/Pagination";
import { X } from "lucide-react";

interface Member {
  login: string;
  avatar_url: string;
  role_name?: string;
}

interface MemberTableProps {
  members: Member[];
  readOnly?: boolean;
}

export function MemberTable({ members, readOnly }: MemberTableProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = members.filter((m) =>
    m.login.toLowerCase().includes(search.toLowerCase())
  );

  const { totalPages, getPage } = usePagination(filtered, 25);
  const pageItems = getPage(page);

  const handleSearch = (value: string) => {
    setSearch(value);
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Input
          placeholder="Search members..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          aria-label="Search members"
        />
        {search && (
          <button onClick={() => handleSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-warm-400 hover:text-warm-600 dark:text-sapphire-400 dark:hover:text-white" aria-label="Clear search">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">User</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Role</th>
              {!readOnly && <th className="px-4 py-3 text-right text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {pageItems.map((member) => (
              <tr key={member.login} className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarImage src={member.avatar_url} alt={member.login} />
                      <AvatarFallback>{member.login.slice(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <Link href={`/members/${member.login}`} className="font-medium text-link hover:text-link-hover hover:underline">
                      {member.login}
                    </Link>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <Badge variant={member.role_name === "admin" ? "default" : "secondary"}>
                    {member.role_name === "admin" ? "owner" : "member"}
                  </Badge>
                </td>
                {!readOnly && (
                  <td className="px-4 py-3 text-right">
                    {member.role_name === "admin" ? (
                      <span className="text-xs text-warm-400 dark:text-sapphire-300">Owner</span>
                    ) : (
                      <Link href={`/members/${member.login}`}>
                        <Button variant="outline" size="sm">Manage</Button>
                      </Link>
                    )}
                  </td>
                )}
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={readOnly ? 2 : 3} className="px-4 py-8 text-center text-warm-400 dark:text-sapphire-300">
                  No members found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
    </div>
  );
}
