import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";

// Allow up to 5 minutes for activity-heavy exports
export const maxDuration = 300;
import { logSensitiveRead } from "@/lib/audit";
import { apiError } from "@/lib/api-error";
import {
  exportMembers,
  exportTeams,
  exportRepos,
  exportAccessMatrix,
  exportAudit,
  exportFullSnapshot,
} from "@/lib/export";

// GET /api/export — generate and download reports
export async function GET(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "admin");
  if (roleError) return roleError;

  const { searchParams } = req.nextUrl;
  const type = searchParams.get("type") || "members";
  const format = (searchParams.get("format") || "csv") as "csv" | "json";
  const from = searchParams.get("from") ? new Date(searchParams.get("from")!) : undefined;
  const to = searchParams.get("to") ? new Date(searchParams.get("to")! + "T23:59:59") : undefined;
  const includeActivity = searchParams.get("activity") === "true";

  try {
    let data: string;
    let filename: string;

    switch (type) {
      case "members":
        data = await exportMembers(format, includeActivity);
        filename = `members.${format}`;
        break;
      case "teams":
        data = await exportTeams(format);
        filename = `teams.${format}`;
        break;
      case "repos":
        data = await exportRepos(format);
        filename = `repos.${format}`;
        break;
      case "access-matrix":
        data = await exportAccessMatrix(format);
        filename = `access-matrix.${format}`;
        break;
      case "audit":
        data = await exportAudit(format, from, to);
        filename = `audit-log.${format}`;
        break;
      case "full":
        data = await exportFullSnapshot(format);
        filename = format === "json" ? "org-snapshot.json" : "org-snapshot-files.json";
        break;
      default:
        return NextResponse.json({ error: "Invalid export type" }, { status: 400 });
    }

    logSensitiveRead(session.user.id, "export_data", `${type}:${format}`);

    const contentType = format === "json" ? "application/json" : "text/csv";

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (err: unknown) {
    return apiError(err, "Failed to generate export");
  }
}
