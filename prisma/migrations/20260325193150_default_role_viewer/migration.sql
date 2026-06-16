-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PanelUser" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "githubUsername" TEXT NOT NULL,
    "email" TEXT,
    "name" TEXT,
    "role" TEXT NOT NULL DEFAULT 'viewer',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_PanelUser" ("active", "createdAt", "email", "githubUsername", "id", "lastLoginAt", "name", "role", "updatedAt") SELECT "active", "createdAt", "email", "githubUsername", "id", "lastLoginAt", "name", "role", "updatedAt" FROM "PanelUser";
DROP TABLE "PanelUser";
ALTER TABLE "new_PanelUser" RENAME TO "PanelUser";
CREATE UNIQUE INDEX "PanelUser_githubUsername_key" ON "PanelUser"("githubUsername");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
