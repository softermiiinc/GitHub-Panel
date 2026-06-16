import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { getUserRepoAccess } from "@/lib/github";
import { logSensitiveRead } from "@/lib/audit";
import { apiError } from "@/lib/api-error";

// GET /api/members/[username]/repos — list repos with access and source
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { username } = await params;

  try {
    const access = await getUserRepoAccess(username);
    logSensitiveRead(session.user.id, "view_member_access", username);
    return NextResponse.json(access);
  } catch (err: unknown) {
    return apiError(err, "Failed to list member repos");
  }
}
