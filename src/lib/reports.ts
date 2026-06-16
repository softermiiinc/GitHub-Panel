import { prisma } from "@/lib/db";
import { sendDiscordWebhook } from "@/lib/notify";

export async function generateOrgReport() {
  // Check if reports are enabled
  const enabledSetting = await prisma.panelSettings.findUnique({
    where: { key: "report_enabled" },
  });
  if (enabledSetting?.value !== "true") return;

  const webhookSetting = await prisma.panelSettings.findUnique({
    where: { key: "report_webhook_url" },
  });
  const webhookUrl = webhookSetting?.value || process.env.NOTIFY_WEBHOOK_URL;
  if (!webhookUrl) return;

  // Get report data from audit log (last 7 days)
  const since = new Date();
  since.setDate(since.getDate() - 7);

  const recentLogs = await prisma.auditLog.findMany({
    where: { createdAt: { gte: since } },
    orderBy: { createdAt: "desc" },
  });

  const newMembers = recentLogs.filter((l) => l.action === "invite_member" && l.status === "success");
  const removedMembers = recentLogs.filter((l) => l.action === "remove_member" && l.status === "success");
  const permChanges = recentLogs.filter((l) =>
    ["set_repo_access", "update_repo", "update_branch_protection"].includes(l.action) && l.status === "success"
  );
  const pendingApprovals = await prisma.pendingApproval.count({
    where: { status: "pending" },
  });

  const lines = [
    "**📊 GitPanel Weekly Report**",
    `_${since.toLocaleDateString()} — ${new Date().toLocaleDateString()}_`,
    "",
    `**New Members:** ${newMembers.length}`,
    ...newMembers.slice(0, 5).map((l) => `  • ${l.target}`),
    newMembers.length > 5 ? `  _...and ${newMembers.length - 5} more_` : "",
    "",
    `**Removed Members:** ${removedMembers.length}`,
    ...removedMembers.slice(0, 5).map((l) => `  • ${l.target}`),
    "",
    `**Permission Changes:** ${permChanges.length}`,
    `**Pending Approvals:** ${pendingApprovals}`,
    "",
    `**Total Actions:** ${recentLogs.length}`,
  ].filter(Boolean);

  const content = lines.join("\n");

  const result = await sendDiscordWebhook(webhookUrl, content);

  // Update last run timestamp
  await prisma.panelSettings.upsert({
    where: { key: "report_last_run" },
    create: { key: "report_last_run", value: new Date().toISOString() },
    update: { value: new Date().toISOString() },
  });

  if (!result.ok) {
    console.error("Failed to send report:", result.error);
  }
}
