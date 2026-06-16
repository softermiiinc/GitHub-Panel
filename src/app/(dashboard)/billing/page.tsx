"use client";

import { useEffect, useState } from "react";
import { PageHeader } from "@/components/PageHeader";
import {
  Activity,
  Package,
  HardDrive,
  AlertTriangle,
  Wallet,
  Bot,
  Cloud,
  Zap,
  Box,
  ChevronDown,
  FolderGit2,
  Search,
} from "lucide-react";

interface SkuSummary {
  sku: string;
  unitType: string;
  totalQuantity: number;
  grossAmount: number;
  discountAmount: number;
  netAmount: number;
  itemCount: number;
}

interface ProductSummary {
  product: string;
  grossAmount: number;
  discountAmount: number;
  netAmount: number;
  itemCount: number;
  skus: SkuSummary[];
}

interface RepoSkuSummary {
  product: string;
  sku: string;
  unitType: string;
  totalQuantity: number;
  netAmount: number;
}

interface RepositorySummary {
  repository: string;
  grossAmount: number;
  discountAmount: number;
  netAmount: number;
  itemCount: number;
  skus: RepoSkuSummary[];
}

type RepoSort =
  | "minutes-desc"
  | "minutes-asc"
  | "gross-desc"
  | "net-desc"
  | "name-asc";

// Sum of Actions usage measured in minutes (unitType "Minutes"); storage
// (GigabyteHours) and other units are excluded.
function repoActionsMinutes(repo: RepositorySummary): number {
  return repo.skus.reduce(
    (sum, s) => (s.unitType.toLowerCase().includes("min") ? sum + s.totalQuantity : sum),
    0
  );
}

const REPO_SORT_LABELS: Record<RepoSort, string> = {
  "minutes-desc": "Most Actions minutes",
  "minutes-asc": "Least Actions minutes",
  "gross-desc": "Highest gross spend",
  "net-desc": "Highest net spend",
  "name-asc": "Name (A–Z)",
};

function sortRepos(repos: RepositorySummary[], sort: RepoSort): RepositorySummary[] {
  const sorted = [...repos];
  sorted.sort((a, b) => {
    switch (sort) {
      case "minutes-desc":
        return repoActionsMinutes(b) - repoActionsMinutes(a);
      case "minutes-asc":
        return repoActionsMinutes(a) - repoActionsMinutes(b);
      case "gross-desc":
        return b.grossAmount - a.grossAmount;
      case "net-desc":
        return b.netAmount - a.netAmount;
      case "name-asc":
        return a.repository.localeCompare(b.repository);
    }
  });
  return sorted;
}

interface BillingResponse {
  period: { year?: number; month?: number };
  summary: {
    totals: { grossAmount: number; discountAmount: number; netAmount: number };
    products: ProductSummary[];
    repositories: RepositorySummary[];
  };
  itemCount: number;
}

const now = new Date();

export default function BillingPage() {
  const [data, setData] = useState<BillingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [year, setYear] = useState<number>(now.getUTCFullYear());
  const [month, setMonth] = useState<number>(now.getUTCMonth() + 1);
  const [repoFilter, setRepoFilter] = useState("");
  const [repoSort, setRepoSort] = useState<RepoSort>("minutes-desc");

  async function fetchBilling(y: number, m: number) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/billing?year=${y}&month=${m}`);
      if (res.status === 403) {
        setError("You do not have access to billing data.");
        return;
      }
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error || "Failed to load billing data");
        return;
      }
      setData(await res.json());
    } catch {
      setError("Failed to load billing data");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchBilling(year, month);
  }, []);

  function handleApply() {
    fetchBilling(year, month);
  }

  const allRepos = data?.summary.repositories ?? [];
  const query = repoFilter.trim().toLowerCase();
  const visibleRepos = sortRepos(
    query
      ? allRepos.filter((r) => r.repository.toLowerCase().includes(query))
      : allRepos,
    repoSort
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing"
        description="GitHub organization usage and spend (enhanced billing platform)"
      />

      {/* Period selector */}
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium text-warm-500 dark:text-sapphire-300 mb-1">Year</label>
          <input
            type="number"
            min={2020}
            max={2100}
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            className="w-24 rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-warm-500 dark:text-sapphire-300 mb-1">Month</label>
          <select
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                {new Date(2000, m - 1, 1).toLocaleString("en-US", { month: "long" })}
              </option>
            ))}
          </select>
        </div>
        <button
          onClick={handleApply}
          disabled={loading}
          className="rounded-lg bg-brand-500 hover:bg-brand-600 disabled:opacity-50 px-4 py-1.5 text-sm font-medium text-sapphire-800 transition-colors"
        >
          {loading ? "Loading…" : "Apply"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-danger-200/60 dark:border-danger-900/60 bg-danger-50/50 dark:bg-danger-950/20 p-6 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-danger-500 shrink-0 mt-0.5" />
          <p className="text-sm text-danger-700 dark:text-danger-300">{error}</p>
        </div>
      )}

      {loading && !data && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="h-40 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
          <div className="h-40 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
          <div className="h-40 rounded-xl bg-warm-200 dark:bg-sapphire-800 animate-pulse" />
        </div>
      )}

      {data && !error && (
        <>
          {/* Total spend */}
          <div className="grid gap-4 md:grid-cols-3">
            <TotalCard
              label="Net spend"
              value={formatCurrency(data.summary.totals.netAmount)}
              hint={`${data.itemCount} line item${data.itemCount === 1 ? "" : "s"}`}
              accent="success"
            />
            <TotalCard
              label="Gross"
              value={formatCurrency(data.summary.totals.grossAmount)}
              hint="Before discount"
              accent="info"
            />
            <TotalCard
              label="Discount"
              value={formatCurrency(data.summary.totals.discountAmount)}
              hint="Applied to gross"
              accent="accent"
            />
          </div>

          {/* Per-product cards */}
          {data.summary.products.length === 0 ? (
            <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-8 text-center">
              <Wallet className="h-12 w-12 mx-auto text-warm-400 dark:text-sapphire-300 mb-3" />
              <p className="text-lg font-semibold">No usage for this period</p>
              <p className="text-sm text-warm-500 dark:text-sapphire-200 mt-1">
                Try a different month, or check back after activity is recorded.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.summary.products.map((p) => (
                <ProductCard key={p.product} summary={p} />
              ))}
            </div>
          )}

          {/* Per-repository breakdown */}
          {allRepos.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-brand-400">
                    By Repository
                  </h2>
                  <p className="text-xs text-warm-400 dark:text-sapphire-300 mt-0.5">
                    Repo-attributable usage (Actions, repo storage). Org-level items
                    like Copilot seats are not included here.
                  </p>
                </div>
                <div className="flex flex-wrap items-end gap-2">
                  <div className="relative">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-warm-400 dark:text-sapphire-300 pointer-events-none" />
                    <input
                      type="text"
                      value={repoFilter}
                      onChange={(e) => setRepoFilter(e.target.value)}
                      placeholder="Filter repositories…"
                      aria-label="Filter repositories by name"
                      className="w-48 rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 pl-8 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                    />
                  </div>
                  <select
                    value={repoSort}
                    onChange={(e) => setRepoSort(e.target.value as RepoSort)}
                    aria-label="Sort repositories"
                    className="rounded-lg border border-warm-200/80 dark:border-sapphire-700/80 bg-white dark:bg-sapphire-900/80 text-sapphire-800 dark:text-warm-100 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                  >
                    {(Object.keys(REPO_SORT_LABELS) as RepoSort[]).map((key) => (
                      <option key={key} value={key}>
                        {REPO_SORT_LABELS[key]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {visibleRepos.length === 0 ? (
                <p className="text-sm text-warm-500 dark:text-sapphire-300 px-1 py-4">
                  No repositories match “{repoFilter}”.
                </p>
              ) : (
                <div className="space-y-2">
                  {visibleRepos.map((r) => (
                    <RepoCard key={r.repository} repo={r} />
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      <p className="text-xs text-warm-400 dark:text-sapphire-300 flex items-center gap-1.5">
        <Wallet className="h-3.5 w-3.5" />
        Source: GitHub Billing REST API · /organizations/&lt;org&gt;/settings/billing/usage
      </p>
    </div>
  );
}

function TotalCard({
  label,
  value,
  hint,
  accent,
}: {
  label: string;
  value: string;
  hint: string;
  accent: "success" | "info" | "accent";
}) {
  const accentClasses = {
    success: "bg-success-100 dark:bg-success-900/30 text-success-600 dark:text-success-400",
    info: "bg-info-100 dark:bg-info-900/30 text-info-600 dark:text-info-400",
    accent: "bg-accent-100 dark:bg-accent-900/30 text-accent-600 dark:text-accent-400",
  }[accent];

  return (
    <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
      <div className="flex items-center gap-3 mb-3">
        <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${accentClasses}`}>
          <Wallet className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm text-warm-500 dark:text-sapphire-200">{label}</p>
          <p className="text-3xl font-bold tabular-nums">{value}</p>
        </div>
      </div>
      <p className="text-xs text-warm-400 dark:text-sapphire-300">{hint}</p>
    </div>
  );
}

function ProductCard({ summary }: { summary: ProductSummary }) {
  const Icon = pickIcon(summary.product);
  return (
    <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 p-6">
      {/* Product header */}
      <div className="flex items-center justify-between gap-3 mb-1">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-10 w-10 rounded-lg bg-brand-100/60 dark:bg-brand-500/15 flex items-center justify-center shrink-0">
            <Icon className="h-5 w-5 text-brand-600 dark:text-brand-400" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold truncate">{summary.product}</p>
            <p className="text-xs text-warm-400 dark:text-sapphire-300">
              {summary.skus.length} SKU{summary.skus.length === 1 ? "" : "s"} · {summary.itemCount} line items
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-2xl font-bold tabular-nums">{formatCurrency(summary.netAmount)}</p>
          <p className="text-xs text-warm-400 dark:text-sapphire-300">net</p>
        </div>
      </div>

      {/* Cost breakdown */}
      <div className="mt-3 pt-3 border-t border-warm-200/60 dark:border-sapphire-800/60 flex items-center justify-between text-xs text-warm-400 dark:text-sapphire-300">
        <span>Gross {formatCurrency(summary.grossAmount)}</span>
        {summary.discountAmount > 0 && (
          <span>− Discount {formatCurrency(summary.discountAmount)}</span>
        )}
      </div>

      {/* SKU breakdown */}
      <div className="mt-4 space-y-2">
        <p className="text-2xs font-medium uppercase tracking-wider text-warm-400 dark:text-sapphire-300">
          By SKU
        </p>
        <div className="space-y-1.5">
          {summary.skus.map((s) => (
            <SkuRow key={`${s.sku}-${s.unitType}`} sku={s} />
          ))}
        </div>
      </div>
    </div>
  );
}

function SkuRow({ sku }: { sku: SkuSummary }) {
  return (
    <div className="grid grid-cols-[1fr_auto_auto] gap-3 items-baseline rounded-md px-2 py-1.5 hover:bg-warm-50 dark:hover:bg-sapphire-800/30">
      <div className="min-w-0">
        <p className="text-sm font-medium truncate" title={sku.sku}>{sku.sku}</p>
      </div>
      <p className="text-xs text-warm-500 dark:text-sapphire-300 tabular-nums whitespace-nowrap">
        {formatNumber(sku.totalQuantity)} {sku.unitType}
      </p>
      <p className="text-sm font-semibold tabular-nums whitespace-nowrap">
        {formatCurrency(sku.netAmount)}
      </p>
    </div>
  );
}

function RepoCard({ repo }: { readonly repo: RepositorySummary }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-xl border border-warm-200/60 dark:border-sapphire-800/60 bg-white dark:bg-sapphire-900/80 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full flex items-center justify-between gap-3 px-4 py-3 hover:bg-warm-50 dark:hover:bg-sapphire-800/30 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-warm-400 dark:text-sapphire-300 transition-transform ${
              open ? "" : "-rotate-90"
            }`}
          />
          <FolderGit2 className="h-4 w-4 shrink-0 text-warm-400 dark:text-sapphire-300" />
          <span className="text-sm font-medium text-brand-600 dark:text-brand-400 truncate">
            {repo.repository}
          </span>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <span className="text-xs text-warm-400 dark:text-sapphire-300 hidden sm:inline">
            {repo.itemCount} line item{repo.itemCount === 1 ? "" : "s"}
          </span>
          <span className="text-sm font-semibold tabular-nums">
            {formatCurrency(repo.netAmount)}
          </span>
        </div>
      </button>
      {open && (
        <div className="border-t border-warm-200/60 dark:border-sapphire-800/60 px-4 pb-2">
          <div className="grid grid-cols-[1fr_auto] gap-3 text-2xs uppercase tracking-wider text-warm-400 dark:text-sapphire-300 py-2 border-b border-warm-100 dark:border-sapphire-800/40">
            <span>SKU</span>
            <span className="text-right">Units</span>
          </div>
          {repo.skus.map((s, i) => (
            <div
              key={`${s.product}-${s.sku}-${s.unitType}`}
              className={`grid grid-cols-[1fr_auto] gap-3 items-baseline py-2 ${
                i < repo.skus.length - 1
                  ? "border-b border-warm-100 dark:border-sapphire-800/40"
                  : ""
              }`}
            >
              <span className="text-sm truncate" title={s.sku}>
                {s.sku}
              </span>
              <span className="text-sm tabular-nums whitespace-nowrap text-warm-500 dark:text-sapphire-200">
                {formatNumber(s.totalQuantity)} {s.unitType}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function pickIcon(product: string) {
  const p = product.toLowerCase();
  if (p.includes("action")) return Activity;
  if (p.includes("package")) return Package;
  if (p.includes("storage")) return HardDrive;
  if (p.includes("copilot")) return Bot;
  if (p.includes("codespace")) return Cloud;
  if (p.includes("premium") || p.includes("request")) return Zap;
  return Box;
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(n);
}

function formatCurrency(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}
