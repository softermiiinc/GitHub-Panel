"use client";

import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Users, FolderGit, GitBranch } from "lucide-react";
import { Tooltip } from "@/components/Tooltip";

interface TeamCardProps {
  slug: string;
  name: string;
  description: string | null;
  privacy: string;
  membersCount: number;
  reposCount: number;
  parentName?: string | null;
  childCount?: number;
}

export function TeamCard({
  slug,
  name,
  description,
  privacy,
  membersCount,
  reposCount,
  parentName,
  childCount,
}: TeamCardProps) {
  return (
    <Link href={`/teams/${slug}`} className="block h-full">
      <Card className="h-full transition-colors hover:border-warm-400 dark:hover:border-sapphire-500">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base truncate min-w-0">{name}</CardTitle>
            <div className="flex items-center gap-1.5">
              {parentName && (
                <Badge variant="outline" className="text-2xs">
                  <GitBranch className="h-3 w-3 mr-0.5" />
                  {parentName}
                </Badge>
              )}
              <Badge variant={privacy === "secret" ? "default" : "secondary"}>
                {privacy}
              </Badge>
            </div>
          </div>
          {description && (
            <Tooltip text={description}>
              <p className="text-sm text-warm-500 dark:text-sapphire-200 line-clamp-2">{description}</p>
            </Tooltip>
          )}
        </CardHeader>
        <CardContent>
          <div className="flex gap-4 text-sm text-warm-500 dark:text-sapphire-200">
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {membersCount} members
            </span>
            <span className="flex items-center gap-1">
              <FolderGit className="h-3.5 w-3.5" />
              {reposCount} repos
            </span>
            {childCount !== undefined && childCount > 0 && (
              <span className="flex items-center gap-1">
                <GitBranch className="h-3.5 w-3.5" />
                {childCount} sub-teams
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
