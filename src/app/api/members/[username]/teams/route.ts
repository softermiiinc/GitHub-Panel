import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { listTeamsForUser } from "@/lib/github";
import { apiError } from "@/lib/api-error";

// GET /api/members/[username]/teams — list teams for a user
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { username } = await params;

  try {
    const teams = await listTeamsForUser(username);
    return NextResponse.json(teams);
  } catch (err: unknown) {
    return apiError(err, "Failed to list member teams");
  }
}
