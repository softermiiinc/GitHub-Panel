import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock the db module before importing backup
vi.mock("@/lib/db", () => ({
  prisma: {
    panelSettings: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
    },
  },
}));

import { isBackupEnabled } from "@/lib/backup";
import { prisma } from "@/lib/db";

const mockFindUnique = vi.mocked(prisma.panelSettings.findUnique);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("isBackupEnabled", () => {
  it("returns false when setting not found", async () => {
    mockFindUnique.mockResolvedValue(null);
    expect(await isBackupEnabled()).toBe(false);
  });

  it("returns false when setting is not 'true'", async () => {
    mockFindUnique.mockResolvedValue({ id: "1", key: "backup_enabled", value: "false" });
    expect(await isBackupEnabled()).toBe(false);
  });

  it("returns true when setting is 'true'", async () => {
    mockFindUnique.mockResolvedValue({ id: "1", key: "backup_enabled", value: "true" });
    expect(await isBackupEnabled()).toBe(true);
  });

  it("returns false on database error", async () => {
    mockFindUnique.mockRejectedValue(new Error("DB error"));
    expect(await isBackupEnabled()).toBe(false);
  });
});
