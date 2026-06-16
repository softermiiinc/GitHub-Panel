"use client";

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Search, Users, GitBranch, FolderGit, X, Keyboard } from "lucide-react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { SHORTCUT_LIST } from "@/components/KeyboardShortcuts";

interface SearchResults {
  members: { login: string; avatar_url: string; role_name?: string }[];
  teams: { name: string; slug: string; privacy: string }[];
  repos: { name: string; visibility: string }[];
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults>({ members: [], teams: [], repos: [] });
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const router = useRouter();

  // Cmd+K / Ctrl+K to open
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Focus input when opened
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
      setQuery("");
      setResults({ members: [], teams: [], repos: [] });
      setSelectedIndex(0);
    }
  }, [open]);

  // Search with debounce
  const search = useCallback(async (q: string) => {
    if (q.length < 2) {
      setResults({ members: [], teams: [], repos: [] });
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      if (res.ok) setResults(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(query), 200);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, search]);

  // Build flat list for keyboard nav
  const allItems = useMemo(() => [
    ...results.members.map((m) => ({ type: "member", label: m.login, href: `/members/${m.login}`, sub: m.role_name === "admin" ? "owner" : "member" })),
    ...results.teams.map((t) => ({ type: "team", label: t.name, href: `/teams/${t.slug}`, sub: t.privacy })),
    ...results.repos.map((r) => ({ type: "repo", label: r.name, href: `/repos/${r.name}`, sub: r.visibility })),
  ], [results]);

  function navigate(href: string) {
    setOpen(false);
    router.push(href);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, allItems.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && allItems[selectedIndex]) {
      e.preventDefault();
      navigate(allItems[selectedIndex].href);
    }
  }

  if (!open) return null;

  const icons: Record<string, typeof Users> = { member: Users, team: GitBranch, repo: FolderGit };
  const hasResults = allItems.length > 0;

  return (
    <>
      {/* Overlay */}
      <div className="fixed inset-0 z-50 bg-sapphire-950/40 backdrop-blur-sm" onClick={() => setOpen(false)} role="presentation" />

      {/* Palette */}
      <div className="fixed top-[20%] left-1/2 -translate-x-1/2 z-50 w-full max-w-lg" role="dialog" aria-label="Search" aria-modal="true">
        <div className="rounded-2xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-950 shadow-2xl overflow-hidden">
          {/* Input */}
          <div className="flex items-center gap-3 px-4 border-b border-warm-100 dark:border-sapphire-800/80">
            <Search className="h-4 w-4 text-warm-400 shrink-0" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => { setQuery(e.target.value); setSelectedIndex(0); }}
              onKeyDown={handleKeyDown}
              placeholder="Search members, teams, repos..."
              className="flex-1 bg-transparent py-3.5 text-sm outline-none placeholder:text-warm-400 dark:placeholder:text-sapphire-500"
            />
            {query && (
              <button onClick={() => setQuery("")} className="text-warm-400 hover:text-warm-600 dark:hover:text-warm-300" aria-label="Clear search">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
            <kbd className="hidden sm:inline-flex items-center rounded-md border border-warm-200 dark:border-sapphire-700 px-1.5 py-0.5 text-2xs text-warm-400 font-mono">ESC</kbd>
          </div>

          {/* Shortcuts when empty */}
          {query.length < 2 && !loading && (
            <div className="max-h-80 overflow-y-auto py-2 px-3">
              <div className="px-2 py-1 flex items-center gap-1.5 text-2xs font-medium text-warm-400 uppercase tracking-wider">
                <Keyboard className="h-3 w-3" />
                Keyboard Shortcuts
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 px-2 py-1">
                {SHORTCUT_LIST.map((s) => (
                  <div key={s.keys} className="flex items-center justify-between py-1.5 text-sm">
                    <span className="text-warm-600 dark:text-sapphire-200">{s.label}</span>
                    <kbd className="inline-flex items-center gap-0.5 rounded-md border border-warm-200 dark:border-sapphire-700 px-1.5 py-0.5 text-2xs text-warm-400 font-mono">{s.keys}</kbd>
                  </div>
                ))}
                <div className="flex items-center justify-between py-1.5 text-sm">
                  <span className="text-warm-600 dark:text-sapphire-200">Search</span>
                  <kbd className="inline-flex items-center gap-0.5 rounded-md border border-warm-200 dark:border-sapphire-700 px-1.5 py-0.5 text-2xs text-warm-400 font-mono">⌘ K</kbd>
                </div>
              </div>
            </div>
          )}

          {/* Results */}
          {query.length >= 2 && (
            <div className="max-h-80 overflow-y-auto py-2">
              {loading && (
                <div className="px-4 py-6 text-center text-sm text-warm-400">Searching...</div>
              )}
              {!loading && !hasResults && (
                <div className="px-4 py-6 text-center text-sm text-warm-400">No results for &ldquo;{query}&rdquo;</div>
              )}
              {!loading && hasResults && (
                <>
                  {results.members.length > 0 && (
                    <div className="px-3 py-1">
                      <div className="px-2 py-1 text-2xs font-medium text-warm-400 uppercase tracking-wider">Members</div>
                      {results.members.map((m, i) => {
                        const idx = i;
                        const Icon = icons.member;
                        return (
                          <button
                            key={m.login}
                            onClick={() => navigate(`/members/${m.login}`)}
                            className={`w-full flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-left transition-colors ${
                              selectedIndex === idx ? "bg-warm-100 dark:bg-sapphire-800" : "hover:bg-warm-50 dark:hover:bg-sapphire-800/50"
                            }`}
                          >
                            <Avatar className="h-6 w-6">
                              <AvatarImage src={m.avatar_url} alt={m.login} />
                              <AvatarFallback><Icon className="h-3 w-3" /></AvatarFallback>
                            </Avatar>
                            <span className="flex-1 font-medium truncate min-w-0">{m.login}</span>
                            <Badge variant="secondary" className="text-2xs shrink-0">{m.role_name === "admin" ? "owner" : "member"}</Badge>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {results.teams.length > 0 && (
                    <div className="px-3 py-1">
                      <div className="px-2 py-1 text-2xs font-medium text-warm-400 uppercase tracking-wider">Teams</div>
                      {results.teams.map((t, i) => {
                        const idx = results.members.length + i;
                        return (
                          <button
                            key={t.slug}
                            onClick={() => navigate(`/teams/${t.slug}`)}
                            className={`w-full flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-left transition-colors ${
                              selectedIndex === idx ? "bg-warm-100 dark:bg-sapphire-800" : "hover:bg-warm-50 dark:hover:bg-sapphire-800/50"
                            }`}
                          >
                            <div className="h-6 w-6 rounded-md bg-warm-100 dark:bg-sapphire-800 flex items-center justify-center">
                              <GitBranch className="h-3 w-3 text-warm-500" />
                            </div>
                            <span className="flex-1 font-medium truncate min-w-0">{t.name}</span>
                            <Badge variant="outline" className="text-2xs shrink-0">{t.privacy}</Badge>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {results.repos.length > 0 && (
                    <div className="px-3 py-1">
                      <div className="px-2 py-1 text-2xs font-medium text-warm-400 uppercase tracking-wider">Repos</div>
                      {results.repos.map((r, i) => {
                        const idx = results.members.length + results.teams.length + i;
                        return (
                          <button
                            key={r.name}
                            onClick={() => navigate(`/repos/${r.name}`)}
                            className={`w-full flex items-center gap-3 rounded-lg px-2 py-2 text-sm text-left transition-colors ${
                              selectedIndex === idx ? "bg-warm-100 dark:bg-sapphire-800" : "hover:bg-warm-50 dark:hover:bg-sapphire-800/50"
                            }`}
                          >
                            <div className="h-6 w-6 rounded-md bg-warm-100 dark:bg-sapphire-800 flex items-center justify-center">
                              <FolderGit className="h-3 w-3 text-warm-500" />
                            </div>
                            <span className="flex-1 font-medium truncate min-w-0">{r.name}</span>
                            <Badge variant={r.visibility === "private" ? "default" : "secondary"} className="text-2xs shrink-0">{r.visibility}</Badge>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center gap-4 px-4 py-2 border-t border-warm-100 dark:border-sapphire-800/80 text-2xs text-warm-400">
            <span><kbd className="font-mono">↑↓</kbd> navigate</span>
            <span><kbd className="font-mono">↵</kbd> open</span>
            <span><kbd className="font-mono">esc</kbd> close</span>
          </div>
        </div>
      </div>
    </>
  );
}
