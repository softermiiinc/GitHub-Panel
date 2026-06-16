import { NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { listBranches } from "@/lib/github";
import { apiError } from "@/lib/api-error";

// GET /api/repos/[name]/branches — list branches
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ name: string }> }
) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { name } = await params;

  try {
    const branches = await listBranches(name);
    return NextResponse.json(
      branches.map((b) => ({
        name: b.name,
        protected: b.protected,
      }))
    );
  } catch (err: unknown) {
    return apiError(err, "Failed to list branches");
  }
}
