import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { getUserActivity } from "@/lib/github";
import { logSensitiveRead } from "@/lib/audit";
import { apiError } from "@/lib/api-error";

// GET /api/members/[username]/activity — get user's GitHub activity
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { username } = await params;

  try {
    const activity = await getUserActivity(username);
    logSensitiveRead(session.user.id, "view_user_activity", username);
    return NextResponse.json(activity);
  } catch (err: unknown) {
    return apiError(err, "Failed to load user activity");
  }
}
