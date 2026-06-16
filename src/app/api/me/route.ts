import { NextResponse } from "next/server";
import { getAuthenticatedSession, hasBillingAccess } from "@/lib/session";

// GET /api/me — get current user info including role
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  return NextResponse.json({
    id: session.user.id,
    githubUsername: session.user.githubUsername,
    name: session.user.name,
    role: session.userRole,
    orgLogin: process.env.GITHUB_ORG || "",
    canViewBilling: hasBillingAccess(session.user.githubUsername, session.userRole),
  });
}
