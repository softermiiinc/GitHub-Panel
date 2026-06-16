import { prisma } from "./db";

interface AuditEntry {
  action: string;
  target: string;
  details?: Record<string, unknown>;
  status: "success" | "failed" | "pending_approval";
  panelUserId: string;
}

/**
 * Log a sensitive read (non-blocking, fire-and-forget).
 * Used for auditing access to sensitive data like member details, repo access maps.
 */
export function logSensitiveRead(panelUserId: string, action: string, target: string) {
  // Fire-and-forget — don't block the response
  prisma.auditLog.create({
    data: { action, target, status: "success", panelUserId },
  }).catch((err) => console.error("Failed to log read:", err));
}

export async function logAction(entry: AuditEntry) {
  return prisma.auditLog.create({
    data: {
      action: entry.action,
      target: entry.target,
      details: entry.details ? JSON.stringify(entry.details) : null,
      status: entry.status,
      panelUserId: entry.panelUserId,
    },
  });
}

export async function getAuditLogs(options?: {
  action?: string;
  target?: string;
  limit?: number;
  offset?: number;
  from?: Date;
  to?: Date;
}) {
  return prisma.auditLog.findMany({
    where: {
      ...(options?.action && { action: options.action }),
      ...(options?.target && { target: { contains: options.target } }),
      ...(options?.from || options?.to
        ? {
            createdAt: {
              ...(options?.from && { gte: options.from }),
              ...(options?.to && { lte: options.to }),
            },
          }
        : {}),
    },
    include: { panelUser: { select: { name: true, githubUsername: true } } },
    orderBy: { createdAt: "desc" },
    take: options?.limit ?? 50,
    skip: options?.offset ?? 0,
  });
}
