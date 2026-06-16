import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession } from "@/lib/session";
import { getAuditLogs } from "@/lib/audit";
import { apiError } from "@/lib/api-error";

const MAX_LIMIT = 200;

// GET /api/audit — list audit logs with optional filters
export async function GET(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const { searchParams } = req.nextUrl;
  const action = searchParams.get("action") ?? undefined;
  const target = searchParams.get("target") ?? undefined;
  const rawLimit = parseInt(searchParams.get("limit") || "", 10);
  const limit = (!isNaN(rawLimit) && rawLimit > 0) ? Math.min(rawLimit, MAX_LIMIT) : undefined;
  const rawOffset = parseInt(searchParams.get("offset") || "", 10);
  const offset = (!isNaN(rawOffset) && rawOffset >= 0) ? rawOffset : undefined;

  const fromStr = searchParams.get("from");
  const toStr = searchParams.get("to");
  const from = fromStr ? new Date(fromStr) : undefined;
  const to = toStr ? new Date(toStr + "T23:59:59") : undefined;

  if (from && isNaN(from.getTime())) {
    return NextResponse.json({ error: "Invalid from date" }, { status: 400 });
  }
  if (to && isNaN(to.getTime())) {
    return NextResponse.json({ error: "Invalid to date" }, { status: 400 });
  }

  try {
    const logs = await getAuditLogs({ action, target, limit, offset, from, to });
    return NextResponse.json(logs);
  } catch (err: unknown) {
    return apiError(err, "Failed to load audit logs");
  }
}
