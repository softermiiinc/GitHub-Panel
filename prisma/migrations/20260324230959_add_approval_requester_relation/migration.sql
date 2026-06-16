-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PendingApproval" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "action" TEXT NOT NULL,
    "target" TEXT NOT NULL,
    "details" TEXT,
    "requestedBy" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "reviewedBy" TEXT,
    "reviewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PendingApproval_requestedBy_fkey" FOREIGN KEY ("requestedBy") REFERENCES "PanelUser" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_PendingApproval" ("action", "createdAt", "details", "id", "requestedBy", "reviewedAt", "reviewedBy", "status", "target") SELECT "action", "createdAt", "details", "id", "requestedBy", "reviewedAt", "reviewedBy", "status", "target" FROM "PendingApproval";
DROP TABLE "PendingApproval";
ALTER TABLE "new_PendingApproval" RENAME TO "PendingApproval";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
