"use client";

import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { getActionLabel } from "@/lib/action-labels";

// Resolved at render time so charts respond to theme changes
function getChartColors() {
  const style = getComputedStyle(document.documentElement);
  return {
    brand: style.getPropertyValue("--color-brand-500").trim() || "#EF9F27",
    muted: style.getPropertyValue("--color-warm-400").trim() || "#9ca3af",
  };
}

interface DailyActivity {
  date: string;
  count: number;
}

interface ActionBreakdown {
  action: string;
  count: number;
}

export function ActivityCharts() {
  const [daily, setDaily] = useState<DailyActivity[]>([]);
  const [breakdown, setBreakdown] = useState<ActionBreakdown[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch("/api/dashboard/activity");
        if (res.ok) {
          const data = await res.json();
          setDaily(data.dailyActivity);
          setBreakdown(
            data.actionBreakdown.map((a: ActionBreakdown) => ({
              ...a,
              action: getActionLabel(a.action),
            }))
          );
        }
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
        <div className="h-64 rounded-xl bg-warm-200 dark:bg-sapphire-700 animate-pulse" />
      </div>
    );
  }

  const colors = typeof document !== "undefined" ? getChartColors() : { brand: "#EF9F27", muted: "#9ca3af" };

  const tooltipStyle = {
    backgroundColor: "rgba(0,0,0,0.8)",
    border: "none",
    borderRadius: "8px",
    fontSize: "12px",
    color: "#fff",
  };

  const axisTick = { fontSize: 10, fill: colors.muted };

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Daily Activity */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Activity (Last 14 Days)</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={daily}>
              <defs>
                <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={colors.brand} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={colors.brand} stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis
                dataKey="date"
                tickFormatter={(v) => new Date(v).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                tick={axisTick}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                labelFormatter={(v) => new Date(v).toLocaleDateString()}
              />
              <Area
                type="monotone"
                dataKey="count"
                stroke={colors.brand}
                strokeWidth={2}
                fill="url(#colorCount)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Action Breakdown */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm font-medium">Action Breakdown</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={breakdown} layout="vertical">
              <XAxis
                type="number"
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <YAxis
                type="category"
                dataKey="action"
                tick={axisTick}
                axisLine={false}
                tickLine={false}
                width={120}
              />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="count" fill={colors.brand} radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
