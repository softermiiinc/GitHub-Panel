-- CreateTable
CREATE TABLE "AccessReviewCycle" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "createdBy" TEXT NOT NULL,
    "completedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "AccessReviewEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "cycleId" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "decision" TEXT NOT NULL DEFAULT 'pending',
    "reviewedBy" TEXT,
    "reviewedAt" DATETIME,
    "notes" TEXT,
    CONSTRAINT "AccessReviewEntry_cycleId_fkey" FOREIGN KEY ("cycleId") REFERENCES "AccessReviewCycle" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
