"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Lock, Unlock, Loader2 } from "lucide-react";

interface ProtectionRules {
  required_pull_request_reviews: {
    required_approving_review_count: number;
    dismiss_stale_reviews: boolean;
  } | null;
  required_status_checks: {
    strict: boolean;
    contexts: string[];
  } | null;
  enforce_admins: boolean;
  allow_force_pushes: boolean;
  allow_deletions: boolean;
  required_linear_history: boolean;
}

interface BranchProtectionFormProps {
  repoName: string;
  branchName: string;
  isOwner: boolean;
  isAdmin: boolean;
}

export function BranchProtectionForm({
  repoName,
  branchName,
  isOwner,
  isAdmin,
}: BranchProtectionFormProps) {
  const [rules, setRules] = useState<ProtectionRules | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Form state
  const [requireReviews, setRequireReviews] = useState(false);
  const [reviewCount, setReviewCount] = useState(1);
  const [dismissStale, setDismissStale] = useState(false);
  const [requireStatusChecks, setRequireStatusChecks] = useState(false);
  const [strictStatus, setStrictStatus] = useState(false);
  const [enforceAdmins, setEnforceAdmins] = useState(false);
  const [allowForcePush, setAllowForcePush] = useState(false);
  const [allowDelete, setAllowDelete] = useState(false);
  const [linearHistory, setLinearHistory] = useState(false);

  useEffect(() => {
    async function fetchProtection() {
      setLoading(true);
      try {
        const res = await fetch(
          `/api/repos/${encodeURIComponent(repoName)}/branches/${encodeURIComponent(branchName)}/protection`
        );
        if (res.ok) {
          const data = await res.json();
          setRules(data);
          if (data) {
            setRequireReviews(!!data.required_pull_request_reviews);
            setReviewCount(data.required_pull_request_reviews?.required_approving_review_count ?? 1);
            setDismissStale(data.required_pull_request_reviews?.dismiss_stale_reviews ?? false);
            setRequireStatusChecks(!!data.required_status_checks);
            setStrictStatus(data.required_status_checks?.strict ?? false);
            setEnforceAdmins(data.enforce_admins ?? false);
            setAllowForcePush(data.allow_force_pushes ?? false);
            setAllowDelete(data.allow_deletions ?? false);
            setLinearHistory(data.required_linear_history ?? false);
          }
        }
      } catch {
        setError("Failed to load branch protection");
      } finally {
        setLoading(false);
      }
    }
    fetchProtection();
  }, [repoName, branchName]);

  async function handleSave() {
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      const res = await fetch(
        `/api/repos/${encodeURIComponent(repoName)}/branches/${encodeURIComponent(branchName)}/protection`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            required_pull_request_reviews: requireReviews
              ? { required_approving_review_count: reviewCount, dismiss_stale_reviews: dismissStale }
              : null,
            required_status_checks: requireStatusChecks
              ? { strict: strictStatus, contexts: [] }
              : null,
            enforce_admins: enforceAdmins,
            allow_force_pushes: allowForcePush,
            allow_deletions: allowDelete,
            required_linear_history: linearHistory,
          }),
        }
      );
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Failed to save protection rules");
        return;
      }
      setSuccess(true);
    } catch {
      setError("Failed to save protection rules");
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove() {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/repos/${encodeURIComponent(repoName)}/branches/${encodeURIComponent(branchName)}/protection`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setError(d.error || "Failed to remove protection");
        return;
      }
      setRules(null);
      setRequireReviews(false);
      setRequireStatusChecks(false);
      setEnforceAdmins(false);
      setAllowForcePush(false);
      setAllowDelete(false);
      setLinearHistory(false);
    } catch {
      setError("Failed to remove protection");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-warm-500 dark:text-sapphire-200 py-4">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading protection rules...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        {rules ? (
          <Badge className="bg-success-100 text-success-700 dark:bg-success-900/30 dark:text-success-300">
            <Lock className="h-3 w-3 mr-1" /> Protected
          </Badge>
        ) : (
          <Badge variant="secondary">
            <Unlock className="h-3 w-3 mr-1" /> Unprotected
          </Badge>
        )}
      </div>

      {error && <p className="text-sm text-danger-600">{error}</p>}
      {success && <p className="text-sm text-success-600">Protection rules saved.</p>}

      <div className="space-y-3">
        {/* Require PR Reviews */}
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={requireReviews}
            onChange={(e) => setRequireReviews(e.target.checked)}
            disabled={!isAdmin}
            className="mt-0.5"
          />
          <div>
            <p className="text-sm font-medium">Require pull request reviews</p>
            {requireReviews && (
              <div className="mt-2 space-y-2 pl-1">
                <div className="flex items-center gap-2">
                  <label className="text-xs text-warm-500 dark:text-sapphire-300">Required approvals:</label>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={reviewCount}
                    onChange={(e) => setReviewCount(Number(e.target.value))}
                    className="w-16 rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 px-2 py-1 text-sm"
                  />
                </div>
                <label className="flex items-center gap-2 text-xs">
                  <input type="checkbox" checked={dismissStale} onChange={(e) => setDismissStale(e.target.checked)} />
                  Dismiss stale reviews on new commits
                </label>
              </div>
            )}
          </div>
        </label>

        {/* Require Status Checks */}
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={requireStatusChecks}
            onChange={(e) => setRequireStatusChecks(e.target.checked)}
            disabled={!isAdmin}
            className="mt-0.5"
          />
          <div>
            <p className="text-sm font-medium">Require status checks to pass</p>
            {requireStatusChecks && (
              <label className="flex items-center gap-2 text-xs mt-2 pl-1">
                <input type="checkbox" checked={strictStatus} onChange={(e) => setStrictStatus(e.target.checked)} />
                Require branches to be up to date
              </label>
            )}
          </div>
        </label>

        {/* Enforce Admins */}
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={enforceAdmins}
            onChange={(e) => setEnforceAdmins(e.target.checked)}
            disabled={!isAdmin}
          />
          <p className="text-sm font-medium">Include administrators</p>
        </label>

        {/* Linear History */}
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={linearHistory}
            onChange={(e) => setLinearHistory(e.target.checked)}
            disabled={!isAdmin}
          />
          <p className="text-sm font-medium">Require linear history</p>
        </label>

        {/* Allow Force Push */}
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={allowForcePush}
            onChange={(e) => setAllowForcePush(e.target.checked)}
            disabled={!isAdmin}
          />
          <p className="text-sm font-medium">Allow force pushes</p>
        </label>

        {/* Allow Deletions */}
        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={allowDelete}
            onChange={(e) => setAllowDelete(e.target.checked)}
            disabled={!isAdmin}
          />
          <p className="text-sm font-medium">Allow deletions</p>
        </label>
      </div>

      {isAdmin && (
        <div className="flex gap-2 pt-2">
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Protection Rules"}
          </Button>
          {rules && isOwner && (
            <Button variant="destructive" onClick={handleRemove} disabled={saving}>
              Remove Protection
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
