"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Users } from "lucide-react";

interface Member {
  login: string;
  avatar_url: string;
  role_name?: string;
}

interface MemberAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  onSelect?: (username: string) => void;
  placeholder?: string;
  exclude?: string[];
  className?: string;
}

export function MemberAutocomplete({
  value,
  onChange,
  onSelect,
  placeholder = "Search members...",
  exclude = [],
  className = "",
}: MemberAutocompleteProps) {
  const [results, setResults] = useState<Member[]>([]);
  const [open, setOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const search = useCallback(
    async (q: string) => {
      if (q.length < 2) {
        setResults([]);
        return;
      }
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          const filtered = (data.members || []).filter(
            (m: Member) => !exclude.includes(m.login)
          );
          setResults(filtered);
          setSelectedIndex(0);
          setOpen(filtered.length > 0);
        }
      } catch {
        // silent
      }
    },
    [exclude]
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(value), 200);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [value, search]);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function handleSelect(login: string) {
    onChange(login);
    setOpen(false);
    onSelect?.(login);
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (!open || results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && results[selectedIndex]) {
      e.preventDefault();
      handleSelect(results[selectedIndex].login);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={`w-full rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40 ${className}`}
      />

      {open && results.length > 0 && (
        <div className="absolute z-40 mt-1 w-full rounded-lg border border-warm-200/60 dark:border-sapphire-700/60 bg-white dark:bg-sapphire-950 shadow-lg overflow-hidden max-h-48 overflow-y-auto">
          {results.map((m, i) => (
            <button
              key={m.login}
              type="button"
              onClick={() => handleSelect(m.login)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm text-left transition-colors ${
                i === selectedIndex
                  ? "bg-warm-100 dark:bg-sapphire-800"
                  : "hover:bg-warm-50 dark:hover:bg-sapphire-800/50"
              }`}
            >
              <Avatar className="h-6 w-6">
                <AvatarImage src={m.avatar_url} alt={m.login} />
                <AvatarFallback>
                  <Users className="h-3 w-3" />
                </AvatarFallback>
              </Avatar>
              <span className="font-medium">{m.login}</span>
              {m.role_name && (
                <span className="ml-auto text-2xs text-warm-400 dark:text-sapphire-400">
                  {m.role_name === "admin" ? "owner" : "member"}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
