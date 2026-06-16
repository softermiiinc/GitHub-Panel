import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedSession, assertBillingAccess } from "@/lib/session";
import { getBillingUsage, type BillingUsageItem } from "@/lib/github";
import { logSensitiveRead } from "@/lib/audit";
import { apiError } from "@/lib/api-error";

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

// GET /api/billing?year=YYYY&month=M — usage report for the org.
// Access: GitHub org owners OR users in AUTO_ADMIN_USERS env var.
// Defaults to the current billing month if year/month aren't provided.
export async function GET(req: NextRequest) {
  const { session, error } = await getAuthenticatedSession();
  if (!session) return error;

  const accessError = assertBillingAccess(
    session.user.githubUsername,
    session.userRole
  );
  if (accessError) return accessError;

  const yearRaw = req.nextUrl.searchParams.get("year");
  const monthRaw = req.nextUrl.searchParams.get("month");
  const year = yearRaw ? Number(yearRaw) : undefined;
  const month = monthRaw ? Number(monthRaw) : undefined;

  if (yearRaw && (Number.isNaN(year) || year! < 2020 || year! > 2100)) {
    return NextResponse.json({ error: "Invalid year" }, { status: 400 });
  }
  if (monthRaw && (Number.isNaN(month) || month! < 1 || month! > 12)) {
    return NextResponse.json({ error: "Invalid month" }, { status: 400 });
  }

  logSensitiveRead(
    session.user.id,
    "view_billing",
    process.env.GITHUB_ORG || "organization"
  );

  try {
    const items = await getBillingUsage({ year, month });
    return NextResponse.json({
      period: { year, month },
      summary: summarize(items),
      itemCount: items.length,
    });
  } catch (err: unknown) {
    return apiError(err, "Failed to fetch billing data");
  }
}

function addProductTotals(
  item: BillingUsageItem,
  productMap: Map<string, ProductSummary>
) {
  // Cost only — quantity intentionally NOT summed at product level because
  // SKUs under one product can have different unitType.
  const product = productMap.get(item.product);
  if (product) {
    product.grossAmount += item.grossAmount;
    product.discountAmount += item.discountAmount;
    product.netAmount += item.netAmount;
    product.itemCount += 1;
    return;
  }
  productMap.set(item.product, {
    product: item.product,
    grossAmount: item.grossAmount,
    discountAmount: item.discountAmount,
    netAmount: item.netAmount,
    itemCount: 1,
    skus: [],
  });
}

function addSkuTotals(
  item: BillingUsageItem,
  skuMap: Map<string, { product: string; data: SkuSummary }>,
  key: string
) {
  const entry = skuMap.get(key);
  if (entry) {
    entry.data.totalQuantity += item.quantity;
    entry.data.grossAmount += item.grossAmount;
    entry.data.discountAmount += item.discountAmount;
    entry.data.netAmount += item.netAmount;
    entry.data.itemCount += 1;
    return;
  }
  skuMap.set(key, {
    product: item.product,
    data: {
      sku: item.sku,
      unitType: item.unitType,
      totalQuantity: item.quantity,
      grossAmount: item.grossAmount,
      discountAmount: item.discountAmount,
      netAmount: item.netAmount,
      itemCount: 1,
    },
  });
}

function addRepoTotals(
  item: BillingUsageItem,
  repoMap: Map<string, RepositorySummary>,
  repoSkuMap: Map<string, { repo: string; data: RepoSkuSummary }>,
  rsKey: string
) {
  const repoName = item.repositoryName;
  if (!repoName) return;
  const repo = repoMap.get(repoName);
  if (repo) {
    repo.grossAmount += item.grossAmount;
    repo.discountAmount += item.discountAmount;
    repo.netAmount += item.netAmount;
    repo.itemCount += 1;
  } else {
    repoMap.set(repoName, {
      repository: repoName,
      grossAmount: item.grossAmount,
      discountAmount: item.discountAmount,
      netAmount: item.netAmount,
      itemCount: 1,
      skus: [],
    });
  }
  const skuEntry = repoSkuMap.get(rsKey);
  if (skuEntry) {
    skuEntry.data.totalQuantity += item.quantity;
    skuEntry.data.netAmount += item.netAmount;
    return;
  }
  repoSkuMap.set(rsKey, {
    repo: repoName,
    data: {
      product: item.product,
      sku: item.sku,
      unitType: item.unitType,
      totalQuantity: item.quantity,
      netAmount: item.netAmount,
    },
  });
}

function summarize(items: BillingUsageItem[]) {
  const productMap = new Map<string, ProductSummary>();
  const skuMap = new Map<string, { product: string; data: SkuSummary }>();
  // JSON.stringify on the key fields keeps keys collision-free across any
  // string content and avoids embedding raw control bytes in the source.
  const skuKey = (product: string, sku: string, unitType: string) =>
    JSON.stringify([product, sku, unitType]);

  const repoMap = new Map<string, RepositorySummary>();
  const repoSkuMap = new Map<string, { repo: string; data: RepoSkuSummary }>();
  const repoSkuKey = (
    repo: string,
    product: string,
    sku: string,
    unitType: string
  ) => JSON.stringify([repo, product, sku, unitType]);

  let totalGross = 0;
  let totalDiscount = 0;
  let totalNet = 0;

  for (const item of items) {
    totalGross += item.grossAmount;
    totalDiscount += item.discountAmount;
    totalNet += item.netAmount;

    addProductTotals(item, productMap);
    addSkuTotals(item, skuMap, skuKey(item.product, item.sku, item.unitType));

    if (item.repositoryName) {
      addRepoTotals(
        item,
        repoMap,
        repoSkuMap,
        repoSkuKey(item.repositoryName, item.product, item.sku, item.unitType)
      );
    }
  }

  // Attach SKU summaries to their products, sorted by netAmount desc.
  for (const { product, data } of skuMap.values()) {
    productMap.get(product)?.skus.push(data);
  }
  for (const product of productMap.values()) {
    product.skus.sort((a, b) => b.netAmount - a.netAmount);
  }

  // Same for repositories.
  for (const { repo, data } of repoSkuMap.values()) {
    repoMap.get(repo)?.skus.push(data);
  }
  for (const repo of repoMap.values()) {
    repo.skus.sort((a, b) => b.netAmount - a.netAmount);
  }

  const products = Array.from(productMap.values()).sort(
    (a, b) => b.netAmount - a.netAmount
  );
  const repositories = Array.from(repoMap.values()).sort(
    (a, b) => b.netAmount - a.netAmount
  );

  return {
    totals: { grossAmount: totalGross, discountAmount: totalDiscount, netAmount: totalNet },
    products,
    repositories,
  };
}
