export async function register() {
  // Only run cron in the server runtime, not during build or in edge
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const cron = await import("node-cron");
    const { generateOrgReport } = await import("@/lib/reports");
    const { runBackup, isBackupEnabled } = await import("@/lib/backup");
    const { checkPatHealth } = await import("@/lib/pat-health");
    const { sendDiscordWebhook } = await import("@/lib/notify");

    // Weekly report — every Monday at 9:00 AM
    cron.default.schedule("0 9 * * 1", async () => {
      try {
        await generateOrgReport();
        console.log("[cron] Weekly report generated");
      } catch (err) {
        console.error("[cron] Failed to generate report:", err);
      }
    });

    // Daily backup — every day at 3:00 AM (only if enabled in Settings)
    cron.default.schedule("0 3 * * *", async () => {
      try {
        const enabled = await isBackupEnabled();
        if (!enabled) return;
        const result = await runBackup();
        console.log(`[cron] Backup: ${result.message}`);
      } catch (err) {
        console.error("[cron] Failed to run backup:", err);
      }
    });

    // Daily PAT health check — every day at 8:00 AM
    cron.default.schedule("0 8 * * *", async () => {
      try {
        const health = await checkPatHealth();
        if (health.warningLevel === "warning" || health.warningLevel === "critical" || health.warningLevel === "expired") {
          const webhookUrl = process.env.NOTIFY_WEBHOOK_URL;
          if (webhookUrl) {
            const emoji = health.warningLevel === "expired" ? "🔴" : health.warningLevel === "critical" ? "🟠" : "🟡";
            const msg = health.warningLevel === "expired"
              ? `${emoji} **GitPanel Alert:** GitHub PAT has **expired**. All panel actions will fail until renewed.`
              : `${emoji} **GitPanel Alert:** GitHub PAT expires in **${health.daysUntilExpiry} day(s)**. Please renew it soon.`;
            await sendDiscordWebhook(webhookUrl, msg);
          }
          console.log(`[cron] PAT health: ${health.warningLevel} (${health.daysUntilExpiry} days)`);
        }
      } catch (err) {
        console.error("[cron] Failed PAT health check:", err);
      }
    });

    console.log("[cron] Scheduled: weekly report (Mon 9AM), daily backup (3AM), PAT check (8AM)");
  }
}
