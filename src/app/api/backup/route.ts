import { NextResponse } from "next/server";
import { getAuthenticatedSession, assertMinRole } from "@/lib/session";
import { readFileSync, existsSync, unlinkSync, statSync } from "fs";
import { execFileSync } from "child_process";
import path from "path";

function getDbPath(): string {
  const url = process.env.DATABASE_URL || "file:./prisma/dev.db";
  return url.replace("file:", "");
}

// GET /api/backup — download SQLite backup (owner only)
export async function GET() {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const roleError = assertMinRole(session.userRole, "owner");
  if (roleError) return roleError;

  try {
    const dbPath = getDbPath();
    const resolvedPath = path.isAbsolute(dbPath)
      ? dbPath
      : path.resolve(process.cwd(), dbPath);

    if (!existsSync(resolvedPath)) {
      return NextResponse.json({ error: "Database file not found" }, { status: 404 });
    }

    // Limit backup size to 500MB
    const MAX_BACKUP_SIZE = 500 * 1024 * 1024;
    const fileSize = statSync(resolvedPath).size;
    if (fileSize > MAX_BACKUP_SIZE) {
      return NextResponse.json({ error: "Database too large for download backup" }, { status: 413 });
    }

    // Create a safe backup using sqlite3 .backup command
    const backupPath = `${resolvedPath}.backup`;
    try {
      execFileSync("sqlite3", [resolvedPath, `.backup ${backupPath}`], {
        timeout: 30000,
      });
    } catch {
      // Fallback: read the file directly (less safe but works without sqlite3 CLI)
      const data = readFileSync(resolvedPath);
      return new NextResponse(data, {
        headers: {
          "Content-Type": "application/octet-stream",
          "Content-Disposition": `attachment; filename="gitpanel-backup-${new Date().toISOString().slice(0, 10)}.db"`,
        },
      });
    }

    const data = readFileSync(backupPath);

    // Clean up backup file
    try { unlinkSync(backupPath); } catch { /* silent */ }

    return new NextResponse(data, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="gitpanel-backup-${new Date().toISOString().slice(0, 10)}.db"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to create backup" }, { status: 500 });
  }
}
