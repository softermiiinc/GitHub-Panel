import { NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { checkPatHealth } from "@/lib/pat-health";

// GET /api/security/pat — check PAT health (owner only)
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  const health = await checkPatHealth();
  return NextResponse.json(health);
}
