import { NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { sendDiscordWebhook, logNotification } from "@/lib/notify";
import { prisma } from "@/lib/db";

// POST /api/notifications/[id]/retry — retry a failed notification
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { id } = await params;

  const notification = await prisma.notificationLog.findUnique({
    where: { id },
  });

  if (!notification) {
    return NextResponse.json({ error: "Notification not found" }, { status: 404 });
  }

  if (notification.status === "sent") {
    return NextResponse.json({ error: "Notification was already sent successfully" }, { status: 400 });
  }

  const webhookUrl = process.env.NOTIFY_WEBHOOK_URL;
  if (!webhookUrl) {
    return NextResponse.json({ error: "No webhook URL configured" }, { status: 400 });
  }

  const result = await sendDiscordWebhook(webhookUrl, notification.message);

  // Log the retry as a new entry to preserve history
  await logNotification(
    notification.action,
    notification.target,
    notification.message,
    result.ok ? "sent" : "failed",
    result.ok ? undefined : result.error
  );

  if (result.ok) {
    return NextResponse.json({ success: true });
  }

  return NextResponse.json(
    { error: result.error || "Retry failed" },
    { status: 502 }
  );
}
