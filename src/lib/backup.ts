import { execFileSync } from "child_process";
import { existsSync, readFileSync, unlinkSync } from "fs";
import path from "path";
import { prisma } from "@/lib/db";

function getDbPath(): string {
  const url = process.env.DATABASE_URL || "file:./prisma/dev.db";
  const raw = url.replace("file:", "");
  return path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw);
}

/**
 * Check if automatic backups are enabled via PanelSettings.
 * Disabled by default — owner must turn on in Settings.
 */
export async function isBackupEnabled(): Promise<boolean> {
  try {
    const setting = await prisma.panelSettings.findUnique({
      where: { key: "backup_enabled" },
    });
    return setting?.value === "true";
  } catch {
    return false;
  }
}

/**
 * Create a SQLite backup and upload to S3 via AWS SDK.
 * Requires BACKUP_S3_BUCKET env var and IAM instance profile.
 */
export async function runBackup(): Promise<{ success: boolean; message: string }> {
  const dbPath = getDbPath();
  const bucket = process.env.BACKUP_S3_BUCKET;

  if (!bucket) {
    return { success: false, message: "BACKUP_S3_BUCKET not configured" };
  }

  if (!existsSync(dbPath)) {
    return { success: false, message: `Database not found at ${dbPath}` };
  }

  const date = new Date().toISOString().slice(0, 10);
  const backupFile = `/tmp/gitpanel-backup-${date}.db`;
  const s3Key = `backups/gitpanel-backup-${date}.db`;

  // Step 1: Create safe backup
  try {
    execFileSync("sqlite3", [dbPath, `.backup ${backupFile}`], { timeout: 30000 });
  } catch {
    return { success: false, message: "Failed to create SQLite backup" };
  }

  // Step 2: Upload to S3 via AWS SDK (uses instance profile)
  try {
    const { S3Client, PutObjectCommand } = await import("@aws-sdk/client-s3");
    const client = new S3Client({ region: process.env.AWS_REGION || "eu-central-1" });

    const fileData = readFileSync(backupFile);
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: s3Key,
        Body: fileData,
        ContentType: "application/octet-stream",
      })
    );

    try { unlinkSync(backupFile); } catch { /* silent */ }

    // Record last backup time
    await prisma.panelSettings.upsert({
      where: { key: "backup_last_run" },
      create: { key: "backup_last_run", value: new Date().toISOString() },
      update: { value: new Date().toISOString() },
    });

    return { success: true, message: `Uploaded to s3://${bucket}/${s3Key}` };
  } catch (err) {
    try { unlinkSync(backupFile); } catch { /* silent */ }
    const msg = err instanceof Error ? err.message : "Unknown error";
    return { success: false, message: `S3 upload failed: ${msg}` };
  }
}
