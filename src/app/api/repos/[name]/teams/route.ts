import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { listRepoTeams } from "@/lib/github";
import { apiError } from "@/lib/api-error";

// GET /api/repos/[name]/teams — list teams with access to this repo
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { name } = await params;

  try {
    const teams = await listRepoTeams(name);
    return NextResponse.json(teams);
  } catch (err: unknown) {
    return apiError(err, "Failed to list repo teams");
  }
}
