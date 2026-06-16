import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { getOrgInfo } from "@/lib/github";
import { apiError } from "@/lib/api-error";

// GET /api/org — get organization info
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const { data } = await getOrgInfo();
    return NextResponse.json({
      name: data.name,
      login: data.login,
      description: data.description,
      plan: data.plan,
      public_repos: data.public_repos,
      total_private_repos: data.total_private_repos,
      owned_private_repos: data.owned_private_repos,
      collaborators: data.collaborators,
      two_factor_requirement_enabled: data.two_factor_requirement_enabled,
    });
  } catch (err: unknown) {
    return apiError(err, "Failed to load organization info");
  }
}
