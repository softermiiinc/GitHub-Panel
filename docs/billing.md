# Billing

## Overview

The Billing page displays GitHub organization usage and spend pulled from GitHub's Enhanced Billing Platform API. Data is broken down by product (Actions, Copilot, Codespaces, etc.) and further by SKU, showing gross amounts, discounts, and net spend for any selected billing month. The page is read-only -- no writes are performed.

## Access Control

Billing data has a dedicated access gate separate from standard panel RBAC. Access is determined by `hasBillingAccess()` in `src/lib/session.ts`.

| Who | Access |
|-----|--------|
| GitHub org **owners** (`role = "owner"`) | Always |
| Users listed in `AUTO_ADMIN_USERS` env var | Always -- regardless of panel role |
| `admin` not in `AUTO_ADMIN_USERS` | No -- `403 Billing access denied` |
| `viewer` | No |

The **Billing** sidebar link is only rendered for users who pass this check. The API route enforces the same check independently.

## Accessing Billing

Navigate to **Billing** in the sidebar. The page loads data for the current UTC month automatically. Only users with billing access will see the sidebar link; all others are redirected with a `403` response if they attempt to access the page directly.

## Period Selector

Use the **Year** and **Month** controls at the top of the page to choose a billing period, then click **Apply** to fetch data for that period.

- **Year**: numeric input, 2020 -- 2100
- **Month**: dropdown, January -- December
- If no period is specified in the API call, GitHub returns data for the current billing month

## Summary Cards

Three cards show org-wide totals for the selected period:

| Card | Description |
|------|-------------|
| **Net spend** | Total billable amount after all discounts. The line item count is shown as a sub-label. |
| **Gross** | Total before discounts |
| **Discount** | Total credits applied -- includes free-tier minutes and plan-level or public-repo discounts |

## Product Breakdown

Each GitHub product with recorded usage appears as a card below the summary. Products are sorted by net spend (highest first). Each card contains:

- **Product name** and icon
- **SKU count** and **line item count** for the period
- **Net amount** (top-right, large)
- **Gross** and **Discount** line (below the header)
- **By SKU** table -- one row per SKU

### SKU Rows

Each SKU row shows:

- **SKU name** -- e.g. `Actions Linux`, `Actions macOS 3-core`, `Copilot Enterprise`
- **Quantity** with unit -- e.g. `13,142 Minutes`, `286.45 GigabyteHours`
- **Net cost** -- net amount for that SKU

SKUs within a product are sorted by net amount (highest first).

## Understanding the Numbers

### Included minutes vs. total minutes

GitHub's billing UI shows Actions minutes capped at the plan's free tier (e.g. 3,000 / 3,000 on Team). The GitPanel Billing page shows **total minutes consumed** across all runs -- free and paid combined. Both figures are correct; they answer different questions:

- **GitHub quota bar**: how much of the free tier was used
- **GitPanel quantity**: actual compute minutes consumed

### macOS minute multiplier

macOS runners consume quota at 10× the rate of Linux. For example, 1,056 macOS minutes counts as 10,560 "quota-minutes" when calculating free-tier consumption. Billing is charged at the actual macOS per-minute rate.

### Gross vs. Net vs. Discount

- **Gross**: face-value cost before any credits
- **Discount**: credits applied (free-tier minutes, plan discounts, public-repo credits)
- **Net**: what GitHub actually charges (`gross − discount`)

### Minor discrepancies with GitHub's billing UI

Small differences between GitPanel and GitHub's own Metered Usage page may appear due to:

- **Data freshness** -- the API and UI caches update independently
- **Rounding** -- GitPanel sums raw line-item amounts; GitHub UI may round at a higher aggregation level
- **Adjustment items** -- refunds or corrections can appear as line items in the API response

## Audit Logging

Every billing data request is recorded in the audit log as a sensitive read:

- **Action**: `view_billing`
- **Actor**: the panel user who fetched the data
- **Resource**: the org name

This ensures all billing data access is traceable even though no writes occur.

## API Endpoint

### `GET /api/billing`

Returns the usage summary for the org grouped by product and SKU.

- **Auth**: Required -- must pass `hasBillingAccess()` (owner or listed in `AUTO_ADMIN_USERS`)
- **Audit**: Logged as `view_billing` (sensitive read)
- **Query params**:

| Param | Type | Default | Description |
|-------|------|---------|-------------|
| `year` | integer | current billing month | Calendar year (2020 -- 2100) |
| `month` | integer | current billing month | Calendar month (1 -- 12) |

- **Response**: `200 OK`
  ```json
  {
    "period": { "year": 2026, "month": 5 },
    "itemCount": 382,
    "summary": {
      "totals": {
        "grossAmount": 144.45,
        "discountAmount": 32.82,
        "netAmount": 111.63
      },
      "products": [
        {
          "product": "actions",
          "grossAmount": 144.45,
          "discountAmount": 32.82,
          "netAmount": 111.63,
          "itemCount": 382,
          "skus": [
            {
              "sku": "Actions macOS 3-core",
              "unitType": "Minutes",
              "totalQuantity": 1056.42,
              "grossAmount": 84.51,
              "discountAmount": 25.01,
              "netAmount": 59.50,
              "itemCount": 127
            }
          ]
        }
      ]
    }
  }
  ```

- **Error responses**:

| Status | Condition |
|--------|-----------|
| `401` | No valid session |
| `403` | `"Billing access denied"` -- user is not an owner and not in `AUTO_ADMIN_USERS` |
| `400` | Invalid `year` or `month` parameter |
| `500` | GitHub API error (message sanitized) |

## Data Source

Data is fetched from the GitHub Enhanced Billing Platform REST API:

```
GET /organizations/{org}/settings/billing/usage
```

The call is made server-side using the shared `GITHUB_PAT`. When no `year` / `month` are provided, GitHub returns usage for the current billing month so far. The response is a flat array of line items which the API route aggregates into product and SKU summaries before returning to the client.

## Configuration

No dedicated settings page controls billing. Access and data source are controlled by env vars:

| Env var | Purpose |
|---------|---------|
| `GITHUB_PAT` | Must have billing-read scope on the org (e.g. `manage_billing:github` or `read:org`) |
| `GITHUB_ORG` | The org whose billing data is fetched |
| `AUTO_ADMIN_USERS` | Comma-separated GitHub usernames granted billing access in addition to org owners |
