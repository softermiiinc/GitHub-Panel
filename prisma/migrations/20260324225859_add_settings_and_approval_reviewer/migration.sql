-- AlterTable
ALTER TABLE "PendingApproval" ADD COLUMN "reviewedBy" TEXT;

-- CreateTable
CREATE TABLE "PanelSettings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "PanelSettings_key_key" ON "PanelSettings"("key");
