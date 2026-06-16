"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { useRole } from "@/components/RoleContext";
import { useToast } from "@/components/Toast";
import { UserMinus, CheckCircle, XCircle } from "lucide-react";

interface Member { login: string; role_name?: string }
interface OffboardResult { step: string; status: "success" | "failed"; detail?: string }

function OffboardingContent() {
  const { isAdmin } = useRole();
  const { toast } = useToast();
  const searchParams = useSearchParams();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedUser, setSelectedUser] = useState(searchParams.get("user") || "");
  const [removeFromOrg, setRemoveFromOrg] = useState(true);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<OffboardResult[] | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    async function fetchMembers() {
      const res = await fetch("/api/members");
      if (res.ok) setMembers(await res.json());
      setLoading(false);
    }
    fetchMembers();
  }, []);

  async function handleOffboard() {
    if (!selectedUser) return;
    if (!confirm(`Are you sure you want to offboard ${selectedUser}? This will remove them from all teams${removeFromOrg ? " and the organization" : ""}. This cannot be undone.`)) return;

    setRunning(true);
    setResults(null);
    try {
      const res = await fetch("/api/offboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: selectedUser, removeFromOrg }),
      });
      const data = await res.json();
      if (res.ok) {
        setResults(data.results);
        toast("success", `Offboarded ${selectedUser}: ${data.success} steps completed${data.failed > 0 ? `, ${data.failed} failed` : ""}`);
      } else {
        toast("error", data.error || "Offboarding failed");
      }
    } catch { toast("error", "Offboarding failed"); }
    finally { setRunning(false); }
  }

  const nonOwnerMembers = members.filter((m) => m.role_name !== "admin");
  const filtered = nonOwnerMembers.filter((m) => m.login.toLowerCase().includes(search.toLowerCase()));

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader title="Offboarding" description="Remove departing members from all teams and the organization" />
        <p className="text-warm-500 dark:text-sapphire-200">You need admin access to offboard members.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Offboarding"
        description="Remove departing members from all teams and the organization"
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <UserMinus className="h-4 w-4" /> Offboard a Member
          </CardTitle>
          <CardDescription>
            Select a member to remove from all teams. Optionally remove from the organization entirely.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            placeholder="Search members..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-sm"
          />

          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-8 rounded-lg bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="max-h-48 overflow-y-auto rounded-lg border border-warm-200/60 dark:border-sapphire-800/60 divide-y divide-warm-50 dark:divide-sapphire-800/50">
              {filtered.map((m) => (
                <label key={m.login} className="flex items-center gap-3 px-3 py-2 hover:bg-warm-50/50 dark:hover:bg-sapphire-800/30 cursor-pointer text-sm">
                  <input
                    type="radio"
                    name="offboard-user"
                    checked={selectedUser === m.login}
                    onChange={() => setSelectedUser(m.login)}
                  />
                  <span className="font-medium">{m.login}</span>
                </label>
              ))}
              {filtered.length === 0 && (
                <div className="px-3 py-4 text-center text-sm text-warm-400">No members found</div>
              )}
            </div>
          )}

          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={removeFromOrg}
              onChange={(e) => setRemoveFromOrg(e.target.checked)}
              className="h-4 w-4 rounded border-warm-300"
            />
            <span className="text-sm">Also remove from the organization</span>
          </label>

          {selectedUser && (
            <div className="rounded-xl border border-caution-200/60 dark:border-caution-800/60 bg-caution-50/50 dark:bg-caution-950/30 p-3 text-sm text-caution-800 dark:text-caution-200">
              This will remove <strong>{selectedUser}</strong> from all teams
              {removeFromOrg && " and from the organization"}.
              This action cannot be undone.
            </div>
          )}

          <Button
            variant="destructive"
            disabled={running || !selectedUser}
            onClick={handleOffboard}
            className="gap-2"
          >
            <UserMinus className="h-4 w-4" />
            {running ? "Offboarding..." : `Offboard ${selectedUser || "..."}`}
          </Button>
        </CardContent>
      </Card>

      {/* Results */}
      {results && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Offboarding Results</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {results.map((r, i) => (
                <div key={i} className="flex items-center gap-2 text-sm">
                  {r.status === "success" ? (
                    <CheckCircle className="h-4 w-4 text-success-500 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 text-danger-500 shrink-0" />
                  )}
                  <span>{r.step}</span>
                  {r.status === "failed" && r.detail && (
                    <Badge variant="destructive" className="text-2xs">{r.detail}</Badge>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function OffboardingPage() {
  return (
    <Suspense fallback={<div className="text-warm-500">Loading...</div>}>
      <OffboardingContent />
    </Suspense>
  );
}
