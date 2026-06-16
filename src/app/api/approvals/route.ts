import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { listApprovals } from "@/lib/approvals";
import { apiError } from "@/lib/api-error";

// GET /api/approvals — list approvals with optional status filter
export async function GET(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const status = req.nextUrl.searchParams.get("status") ?? undefined;

  try {
    const approvals = await listApprovals(status);
    return NextResponse.json(approvals);
  } catch (err: unknown) {
    return apiError(err, "Failed to list approvals");
  }
}
