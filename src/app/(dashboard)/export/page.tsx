"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from "@/components/ui/card";
import { PageHeader } from "@/components/PageHeader";
import { useRole } from "@/components/RoleContext";
import { useToast } from "@/components/Toast";
import { cn } from "@/lib/utils";
import {
  Users,
  GitBranch,
  FolderGit,
  Grid3X3,
  ScrollText,
  Download,
  FileJson,
  FileSpreadsheet,
} from "lucide-react";

type Format = "csv" | "json";

const exports = [
  {
    type: "members",
    label: "Members",
    description: "All org members with roles. Optionally include GitHub activity.",
    icon: Users,
    hasActivity: true,
  },
  {
    type: "teams",
    label: "Teams",
    description: "Teams with members and repo access",
    icon: GitBranch,
  },
  {
    type: "repos",
    label: "Repositories",
    description: "Repos with visibility, teams, and collaborators",
    icon: FolderGit,
  },
  {
    type: "access-matrix",
    label: "Access Matrix",
    description: "User × Repo permission map with sources",
    icon: Grid3X3,
  },
  {
    type: "audit",
    label: "Audit Log",
    description: "All actions with timestamps and users",
    icon: ScrollText,
    hasDateRange: true,
  },
];

export default function ExportPage() {
  const { isAdmin } = useRole();
  const { toast } = useToast();
  const [format, setFormat] = useState<Format>("csv");
  const [downloading, setDownloading] = useState<string | null>(null);
  const [auditFrom, setAuditFrom] = useState("");
  const [auditTo, setAuditTo] = useState("");
  const [includeActivity, setIncludeActivity] = useState(false);

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <PageHeader title="Export" description="Download organization reports" />
        <p className="text-warm-500 dark:text-sapphire-200">You need admin access to export data.</p>
      </div>
    );
  }

  async function handleDownload(type: string) {
    setDownloading(type);
    try {
      const params = new URLSearchParams({ type, format });
      if (type === "audit" && auditFrom) params.set("from", auditFrom);
      if (type === "audit" && auditTo) params.set("to", auditTo);
      if (type === "members" && includeActivity) params.set("activity", "true");

      const res = await fetch(`/api/export?${params}`);
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast("error", data.error || "Export failed");
        return;
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.headers.get("Content-Disposition")?.match(/filename="(.+)"/)?.[1] || `export.${format}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast("success", `${type} exported as ${format.toUpperCase()}`);
    } catch {
      toast("error", "Export failed");
    } finally {
      setDownloading(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Export" description="Download organization reports for audit and compliance" />

      {/* Format Toggle */}
      <div className="flex items-center gap-4">
        <span className="text-sm text-warm-500 dark:text-sapphire-200">Format:</span>
        <div className="inline-flex rounded-lg bg-warm-100 dark:bg-sapphire-800/80 p-1">
          <button
            onClick={() => setFormat("csv")}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all",
              format === "csv"
                ? "bg-white dark:bg-sapphire-700 text-sapphire-800 dark:text-warm-100 shadow-sm"
                : "text-warm-500 dark:text-sapphire-200"
            )}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            onClick={() => setFormat("json")}
            className={cn(
              "flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-all",
              format === "json"
                ? "bg-white dark:bg-sapphire-700 text-sapphire-800 dark:text-warm-100 shadow-sm"
                : "text-warm-500 dark:text-sapphire-200"
            )}
          >
            <FileJson className="h-3.5 w-3.5" />
            JSON
          </button>
        </div>
      </div>

      {/* Full Snapshot */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Full Organization Snapshot</CardTitle>
              <CardDescription>Complete export of all members, teams, repos, permissions, and audit log</CardDescription>
            </div>
            <Button
              onClick={() => handleDownload("full")}
              disabled={downloading === "full"}
              className="gap-2"
            >
              <Download className="h-4 w-4" />
              {downloading === "full" ? "Generating..." : "Download"}
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* Individual Exports */}
      <div className="grid gap-4 md:grid-cols-2">
        {exports.map((exp) => (
          <Card key={exp.type}>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-warm-100 dark:bg-sapphire-800 p-2">
                  <exp.icon className="h-4 w-4 text-warm-500 dark:text-sapphire-200" />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-sm">{exp.label}</CardTitle>
                  <CardDescription className="text-xs">{exp.description}</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {exp.hasActivity && (
                <div className="mb-3 space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer text-sm">
                    <input
                      type="checkbox"
                      checked={includeActivity}
                      onChange={(e) => setIncludeActivity(e.target.checked)}
                      className="h-4 w-4 rounded border-warm-300"
                    />
                    Include GitHub activity
                  </label>
                  {includeActivity && (
                    <div className="rounded-lg border border-caution-200/60 dark:border-caution-800/60 bg-caution-50/50 dark:bg-caution-950/30 px-3 py-2 text-xs text-caution-800 dark:text-caution-200">
                      This will scan repos for each member&apos;s commits and PRs. May take several minutes for large organizations. Do not close the tab.
                    </div>
                  )}
                </div>
              )}
              {exp.hasDateRange && (
                <div className="flex gap-2 mb-3">
                  <Input
                    type="date"
                    value={auditFrom}
                    onChange={(e) => setAuditFrom(e.target.value)}
                    className="max-w-[140px] text-xs"
                    placeholder="From"
                  />
                  <Input
                    type="date"
                    value={auditTo}
                    onChange={(e) => setAuditTo(e.target.value)}
                    className="max-w-[140px] text-xs"
                    placeholder="To"
                  />
                </div>
              )}
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleDownload(exp.type)}
                disabled={downloading === exp.type}
                className="gap-2"
              >
                <Download className="h-3.5 w-3.5" />
                {downloading === exp.type ? "Generating..." : `Export ${format.toUpperCase()}`}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
