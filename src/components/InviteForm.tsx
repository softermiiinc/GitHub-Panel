"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/Toast";

interface InviteResult {
  username: string;
  status: "success" | "error" | "pending";
  message: string;
}

export function InviteForm() {
  const { toast } = useToast();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<InviteResult[]>([]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;

    const usernames = input
      .split(/[,\n]/)
      .map((u) => u.trim())
      .filter(Boolean);

    if (usernames.length === 0) return;

    setLoading(true);
    setResults([]);

    const newResults: InviteResult[] = [];

    for (const username of usernames) {
      try {
        const res = await fetch("/api/members", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ username }),
        });

        const data = await res.json();

        if (!res.ok) {
          newResults.push({
            username,
            status: "error",
            message: data.error || "Failed",
          });
        } else if (data.pending) {
          newResults.push({
            username,
            status: "pending",
            message: "Sent to approval queue",
          });
        } else {
          newResults.push({
            username,
            status: "success",
            message: "Invited",
          });
        }
      } catch {
        newResults.push({
          username,
          status: "error",
          message: "Network error",
        });
      }
    }

    setResults(newResults);
    const successCount = newResults.filter((r) => r.status === "success").length;
    const pendingCount = newResults.filter((r) => r.status === "pending").length;
    const errorCount = newResults.filter((r) => r.status === "error").length;
    if (successCount > 0) toast("success", `${successCount} invitation${successCount > 1 ? "s" : ""} sent`);
    if (pendingCount > 0) toast("info", `${pendingCount} sent to approval queue`);
    if (errorCount > 0) toast("error", `${errorCount} failed`);
    if (newResults.every((r) => r.status === "success" || r.status === "pending")) {
      setInput("");
    }
    setLoading(false);
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-md space-y-4">
      <div>
        <label
          htmlFor="usernames"
          className="mb-2 block text-sm font-medium text-warm-700 dark:text-warm-300"
        >
          GitHub Usernames
        </label>
        <textarea
          id="usernames"
          placeholder="One username per line, or comma-separated&#10;e.g. octocat, mona"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          rows={4}
          className="flex w-full rounded-lg border border-warm-200 dark:border-sapphire-700 bg-white dark:bg-sapphire-900 px-3 py-2 text-sm placeholder:text-warm-400 dark:placeholder:text-sapphire-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30 focus-visible:border-brand-500/50 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>
      <Button type="submit" disabled={loading || !input.trim()}>
        {loading ? "Inviting..." : "Send Invitations"}
      </Button>
      {results.length > 0 && (
        <div className="space-y-1">
          {results.map((r, i) => (
            <p
              key={i}
              className={`text-sm ${
                r.status === "success"
                  ? "text-success-600"
                  : r.status === "pending"
                    ? "text-info-600"
                    : "text-danger-600"
              }`}
            >
              <span className="font-medium">{r.username}</span>: {r.message}
            </p>
          ))}
        </div>
      )}
    </form>
  );
}
