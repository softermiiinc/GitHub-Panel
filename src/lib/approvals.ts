import { prisma } from "./db";
import { getSetting } from "./settings";
import { logAction } from "./audit";
import { notifyOwner } from "./notify";
import {
  inviteMember,
  removeMember,
  createTeam,
  deleteTeam,
  addTeamMember,
  removeTeamMember,
  addTeamRepo,
  removeTeamRepo,
  cancelInvitation,
  addOutsideCollaborator,
  removeCollaborator,
  updateRepoVisibility,
} from "./github";

const DEFAULT_APPROVAL_ACTIONS = ["remove_member", "delete_team", "update_repo"];

export async function getApprovalRequiredActions(): Promise<string[]> {
  const raw = await getSetting("approval_required_actions");
  if (!raw) return DEFAULT_APPROVAL_ACTIONS;
  try {
    return JSON.parse(raw);
  } catch {
    return DEFAULT_APPROVAL_ACTIONS;
  }
}

export async function isApprovalRequired(action: string): Promise<boolean> {
  const actions = await getApprovalRequiredActions();
  return actions.includes(action);
}

export async function createApproval(params: {
  action: string;
  target: string;
  details?: Record<string, unknown>;
  requestedBy: string;
  requestedByUsername: string;
}) {
  // Prevent duplicate pending approvals for same action+target
  const existing = await prisma.pendingApproval.findFirst({
    where: { action: params.action, target: params.target, status: "pending" },
  });
  if (existing) {
    throw new Error(`A pending approval already exists for ${params.action} on ${params.target}`);
  }

  const approval = await prisma.pendingApproval.create({
    data: {
      action: params.action,
      target: params.target,
      details: params.details ? JSON.stringify(params.details) : null,
      requestedBy: params.requestedBy,
    },
  });

  await logAction({
    action: params.action,
    target: params.target,
    details: { approvalId: approval.id, ...params.details },
    status: "pending_approval",
    panelUserId: params.requestedBy,
  });

  await notifyOwner(
    `${params.requestedByUsername} requested approval for ${params.action} on ${params.target}`,
    "approval_requested",
    params.target
  );

  return approval;
}

export async function executeApproval(id: string, reviewerId: string) {
  const approval = await prisma.pendingApproval.findUnique({ where: { id } });

  if (!approval || approval.status !== "pending") {
    throw new Error("Approval not found or already processed");
  }

  if (approval.requestedBy === reviewerId) {
    throw new Error("Cannot approve your own request");
  }

  const details = approval.details ? JSON.parse(approval.details) : {};

  // Mark as approved first to prevent double-execution
  await prisma.pendingApproval.update({
    where: { id },
    data: { status: "approved", reviewedBy: reviewerId, reviewedAt: new Date() },
  });

  try {
    // Execute the stored action
    await dispatchAction(approval.action, approval.target, details);

    await logAction({
      action: approval.action,
      target: approval.target,
      details: { approvalId: id, approvedBy: reviewerId },
      status: "success",
      panelUserId: reviewerId,
    });
  } catch (err) {
    // Execution failed — mark as failed so it can be retried or investigated
    await prisma.pendingApproval.update({
      where: { id },
      data: { status: "failed" },
    });

    const message = err instanceof Error ? err.message : "Unknown error";
    await logAction({
      action: approval.action,
      target: approval.target,
      details: { approvalId: id, approvedBy: reviewerId, error: message },
      status: "failed",
      panelUserId: reviewerId,
    });

    throw err;
  }

  return approval;
}

export async function rejectApproval(id: string, reviewerId: string) {
  const approval = await prisma.pendingApproval.findUnique({ where: { id } });

  if (!approval || approval.status !== "pending") {
    throw new Error("Approval not found or already processed");
  }

  if (approval.requestedBy === reviewerId) {
    throw new Error("Cannot reject your own request");
  }

  await prisma.pendingApproval.update({
    where: { id },
    data: { status: "rejected", reviewedBy: reviewerId, reviewedAt: new Date() },
  });

  await logAction({
    action: approval.action,
    target: approval.target,
    details: { approvalId: id, rejectedBy: reviewerId },
    status: "failed",
    panelUserId: reviewerId,
  });

  return approval;
}

export async function listApprovals(status?: string) {
  return prisma.pendingApproval.findMany({
    where: status ? { status } : undefined,
    include: { requester: { select: { githubUsername: true, name: true } } },
    orderBy: { createdAt: "desc" },
  });
}

async function dispatchAction(
  action: string,
  target: string,
  details: Record<string, unknown>
) {
  switch (action) {
    case "invite_member":
      await inviteMember(target);
      break;
    case "remove_member":
      await removeMember(target);
      break;
    case "create_team":
      await createTeam(
        target,
        details.description as string | undefined,
        (details.privacy as "closed" | "secret") ?? "closed",
        details.parent_team_id as number | undefined
      );
      break;
    case "delete_team":
      await deleteTeam(target);
      break;
    case "add_to_team":
      await addTeamMember(
        details.slug as string,
        details.username as string,
        (details.role as "member" | "maintainer") ?? "member"
      );
      break;
    case "remove_from_team":
      await removeTeamMember(
        details.slug as string,
        details.username as string
      );
      break;
    case "set_repo_access":
      if (details.action === "removed" || details.action === "removed_collaborator") {
        if (details.type === "collaborator") {
          await removeCollaborator(details.repo as string, details.username as string);
        } else {
          await removeTeamRepo(details.slug as string, details.repo as string);
        }
      } else if (details.type === "collaborator") {
        await addOutsideCollaborator(
          details.repo as string,
          details.username as string,
          (details.permission as "pull" | "push") ?? "push"
        );
      } else {
        await addTeamRepo(
          details.slug as string,
          details.repo as string,
          (details.permission as "pull" | "push" | "maintain" | "triage") ?? "push"
        );
      }
      break;
    case "cancel_invitation":
      await cancelInvitation(Number(target));
      break;
    case "update_repo":
      await updateRepoVisibility(target, details.visibility !== "public");
      break;
    default:
      throw new Error(`Unknown action: ${action}`);
  }
}
