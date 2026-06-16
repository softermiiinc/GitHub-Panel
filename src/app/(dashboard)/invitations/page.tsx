"use client";

import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState } from "@/components/EmptyState";
import { ResponsiveTable } from "@/components/ResponsiveTable";
import { useRole } from "@/components/RoleContext";
import { MailX } from "lucide-react";

interface Invitation {
  id: number;
  login: string | null;
  email: string | null;
  role: string;
  created_at: string;
  inviter: {
    login: string;
  } | null;
}

export default function InvitationsPage() {
  const { isAdmin } = useRole();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<number | null>(null);

  useEffect(() => {
    fetchInvitations();
  }, []);

  async function fetchInvitations() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/invitations");
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Failed to load invitations");
        return;
      }
      setInvitations(await res.json());
    } catch {
      setError("Failed to load invitations");
    } finally {
      setLoading(false);
    }
  }

  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  async function handleCancel(invitationId: number) {
    setCancelling(invitationId);
    setError(null);
    setInfoMsg(null);
    try {
      const res = await fetch("/api/invitations", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invitationId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Failed to cancel invitation");
        return;
      }
      if (data.pending) {
        setInfoMsg("Cancellation sent to approval queue.");
        return;
      }
      setInvitations((prev) => prev.filter((i) => i.id !== invitationId));
    } catch {
      setError("Failed to cancel invitation");
    } finally {
      setCancelling(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Invitations" description="View and manage pending organization invitations" />
        <div className="space-y-4">
          <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Invitations" description="View and manage pending organization invitations" />

      {error && <p className="text-sm text-danger-600">{error}</p>}
      {infoMsg && <p className="text-sm text-info-600">{infoMsg}</p>}

      <ResponsiveTable>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-warm-100 dark:border-sapphire-800/80 bg-warm-50/50 dark:bg-sapphire-900/50">
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">
                Invitee
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">
                Role
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">
                Invited By
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">
                Date
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-warm-400 dark:text-sapphire-300 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {invitations.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <EmptyState icon={MailX} title="No pending invitations" description="All organization invitations have been accepted or cancelled" />
                </td>
              </tr>
            ) : (
              invitations.map((inv) => (
                <tr
                  key={inv.id}
                  className="border-b border-warm-200/40 dark:border-sapphire-700/30 last:border-0 even:bg-warm-50/40 dark:even:bg-sapphire-800/15 hover:bg-warm-100/50 dark:hover:bg-sapphire-700/20"
                >
                  <td className="px-4 py-3 font-medium">
                    {inv.login ? (
                      <a
                        href={`https://github.com/${inv.login}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-link hover:text-link-hover hover:underline"
                      >
                        {inv.login}
                      </a>
                    ) : (
                      inv.email || "Unknown"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="secondary">{inv.role}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {inv.inviter?.login ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-warm-500 dark:text-sapphire-200">
                    {new Date(inv.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {isAdmin && (
                      <ConfirmDialog
                        title="Cancel Invitation?"
                        description={`Cancel the invitation for ${inv.login || inv.email || "this user"}?`}
                        onConfirm={() => handleCancel(inv.id)}
                        destructive
                        triggerLabel="Cancel"
                        loading={cancelling === inv.id}
                      />
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </ResponsiveTable>
    </div>
  );
}
