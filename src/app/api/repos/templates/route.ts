import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { listRepos } from "@/lib/github";
import { apiError } from "@/lib/api-error";

// GET /api/repos/templates — list template repos
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  try {
    const repos = await listRepos();
    const templates = repos
      .filter((r) => r.is_template)
      .map((r) => ({
        name: r.name,
        description: r.description,
        visibility: r.visibility,
      }));
    return NextResponse.json(templates);
  } catch (err: unknown) {
    return apiError(err, "Failed to list template repos");
  }
}
