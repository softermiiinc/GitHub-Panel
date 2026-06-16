import { prisma } from "@/lib/db";

function escapeMarkdown(text: string): string {
  return text.replace(/[*_~`|\\]/g, (ch) => `\\${ch}`);
}

/** Reusable: send content to a Discord webhook URL. Returns { ok, error? }. */
export async function sendDiscordWebhook(
  webhookUrl: string,
  content: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
    if (res.ok) return { ok: true };
    return { ok: false, error: `HTTP ${res.status}` };
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : "Unknown error";
    return { ok: false, error: errMsg };
  }
}

export async function notifyOwner(
  message: string,
  action: string,
  target: string
) {
  const webhookUrl = process.env.NOTIFY_WEBHOOK_URL;

  if (!webhookUrl) {
    await logNotification(action, target, message, "skipped", "No webhook URL configured");
    return;
  }

  const safeAction = escapeMarkdown(action);
  const safeTarget = escapeMarkdown(target);
  const safeMessage = escapeMarkdown(message);

  const content = `**GitPanel Action**\n**Action:** ${safeAction}\n**Target:** ${safeTarget}\n**Details:** ${safeMessage}`;

  const result = await sendDiscordWebhook(webhookUrl, content);

  if (result.ok) {
    await logNotification(action, target, content, "sent");
  } else {
    await logNotification(action, target, content, "failed", result.error);
    console.error("Failed to send notification:", result.error);
  }
}

export async function logNotification(
  action: string,
  target: string,
  message: string,
  status: string,
  error?: string
) {
  try {
    await prisma.notificationLog.create({
      data: { action, target, message, status, error },
    });
  } catch (e) {
    console.error("Failed to log notification:", e);
  }
}
