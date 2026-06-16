"use client";

import { useState } from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Pagination, usePagination } from "@/components/Pagination";
import { X } from "lucide-react";
import { Tooltip } from "@/components/Tooltip";

interface Repo {
  name: string;
  visibility: string;
  updated_at: string;
  description: string | null;
}

interface RepoTableProps {
  repos: Repo[];
}

export function RepoTable({ repos }: RepoTableProps) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const filtered = repos.filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase())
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
          placeholder="Search repos..."
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          aria-label="Search repos"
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
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Name</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Visibility</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">Last Updated</th>
            </tr>
          </thead>
          <tbody>
            {pageItems.map((repo) => (
              <tr
                key={repo.name}
                className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20"
              >
                <td className="px-4 py-3">
                  <Tooltip text={repo.name}>
                    <Link href={`/repos/${repo.name}`} className="font-medium text-link hover:text-link-hover hover:underline truncate max-w-[200px]">
                      {repo.name}
                    </Link>
                  </Tooltip>
                  {repo.description && (
                    <Tooltip text={repo.description}>
                      <p className="mt-0.5 text-xs text-warm-500 dark:text-sapphire-200 line-clamp-1">
                        {repo.description}
                      </p>
                    </Tooltip>
                  )}
                </td>
                <td className="px-4 py-3">
                  <Badge variant={repo.visibility === "private" ? "default" : "secondary"}>
                    {repo.visibility}
                  </Badge>
                </td>
                <td className="px-4 py-3 text-warm-500 dark:text-sapphire-200">
                  {new Date(repo.updated_at).toLocaleDateString()}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={3} className="px-4 py-8 text-center text-warm-400 dark:text-sapphire-300">
                  No repos found.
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
