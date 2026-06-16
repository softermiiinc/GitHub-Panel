# Security & Compliance

The Security page provides two tabs: **2FA Compliance** and **Stale Access**. A separate **Access Reviews** feature supports periodic review cycles.

## 2FA Compliance

Navigate to **Security > 2FA Compliance**. The dashboard shows:

- **Compliance percentage** with a color-coded progress bar (green >= 90%, amber >= 70%, red below)
- **Total members** and how many have 2FA enabled
- **Non-compliant members** listed in a table, each linking to their member detail page

### Enforcing 2FA (Owner Only)

Owners see an "Enforce 2FA" button when non-compliant members exist. **Warning:** enabling the org-level 2FA requirement immediately removes all members who do not have 2FA enabled. This cannot be undone. A confirmation dialog shows exactly how many members will be affected.

## Stale Access Detection

Navigate to **Security > Stale Access**. Configure two thresholds before scanning:

- **User threshold** (default 90 days) -- members who have not logged into the panel within this period
- **Repo threshold** (default 180 days) -- repositories with no push activity (based on GitHub's `pushed_at` timestamp)

Click "Scan" to run the analysis. Results show two lists:

- **Stale Users** -- sorted by most stale first; members who never logged into the panel appear at the top
- **Stale Repos** -- sorted by days since last push; archived repos are excluded

Each item links to its detail page for further action.

## Access Reviews

Access reviews let owners periodically audit every member's continued access.

### Creating a Review Cycle

**Role required:** owner

1. Navigate to **Access Reviews** and click "Create Review"
2. Enter a cycle name (e.g., "Q1 2026 Review")
3. The system snapshots all current org members as review entries, each starting with a "pending" decision

### Reviewing Entries

Open a cycle to see all entries. For each member, the reviewer can:

- **Confirm** -- the member's access is valid
- **Revoke** -- flag for removal (with optional notes, max 500 chars)

### Completing a Cycle

Once all entries are reviewed, the owner can mark the cycle as **completed** or **cancelled**. Every decision is audit-logged with the reviewer's identity and timestamp.

### API Reference

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/api/security/2fa` | any | 2FA compliance stats |
| POST | `/api/security/2fa` | owner | Toggle org 2FA requirement |
| GET | `/api/security/stale` | any | Stale access scan (query: `userDays`, `repoDays`) |
| GET | `/api/access-reviews` | any | List all review cycles |
| POST | `/api/access-reviews` | owner | Create a new cycle |
| GET | `/api/access-reviews/[id]` | any | Get cycle with entries |
| PATCH | `/api/access-reviews/[id]` | owner | Complete or cancel a cycle |
| PATCH | `/api/access-reviews/[id]/entries/[entryId]` | owner | Set entry decision (confirmed/revoked) |
