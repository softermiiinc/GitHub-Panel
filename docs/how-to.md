# GitPanel How-To Guide

Complete reference for developing, deploying, and operating the GitHub Org Admin Panel.

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [Local Development Setup](#local-development-setup)
- [Project Structure](#project-structure)
- [Environment Variables](#environment-variables)
- [Database](#database)
- [Authentication Flow](#authentication-flow)
- [RBAC (Roles)](#rbac-roles)
- [Key Features — How They Work](#key-features--how-they-work)
- [Docker Build](#docker-build)
- [CI/CD Pipeline](#cicd-pipeline)
- [CI/CD Secrets](#cicd-secrets)
- [Production Deployment](#production-deployment)
- [Cron Jobs](#cron-jobs)
- [Security Hardening](#security-hardening)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

### Required for local development

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | 24+ | Runtime (matches Dockerfile `node:24-alpine`) |
| npm | 10+ | Dependency management (ships with Node 24) |
| Git | any | Version control |

### Required for containerized development

| Tool | Version | Purpose |
|------|---------|---------|
| Docker | 24+ | Container runtime |
| Docker Compose | v2+ | Multi-container orchestration |

### GitHub requirements

1. **GitHub OAuth App** — needed for NextAuth sign-in.
   - Go to **GitHub > Settings > Developer settings > OAuth Apps > New OAuth App**.
   - Set the **Authorization callback URL** to `http://localhost:3000/api/auth/callback/github` for local dev.
   - Note the **Client ID** and **Client Secret**.

2. **GitHub Personal Access Token (PAT)** — the org owner's classic PAT used by the panel to call the GitHub API.
   - Go to **GitHub > Settings > Developer settings > Personal access tokens > Tokens (classic) > Generate new token**.
   - Required scopes: `admin:org`, `repo`, `read:org`.
   - Keep this token safe. It is the most sensitive credential in the system.

3. **GitHub Organization** — you must be an admin (owner) of the target organization, or have an owner generate the PAT for you.

### Required for production only

| Tool | Purpose |
|------|---------|
| A container host | Runs the Docker image (any VM or PaaS that runs containers) |
| TLS termination | A reverse proxy, load balancer, or edge service in front of the app |
| (optional) S3-compatible bucket | Automated daily database backups |
| (optional) Edge auth gate | e.g. Cloudflare Zero Trust Access, for defense in depth |

---

## Local Development Setup

### 1. Clone the repository

```bash
git clone https://github.com/softermiiinc/GitHub-Panel.git
cd GitHub-Panel
```

### 2. Install dependencies

```bash
npm ci
```

This performs a clean install from `package-lock.json`. Key dependencies:
- `next` (v16) — App Router framework
- `next-auth` (v5 beta) — GitHub OAuth authentication
- `@octokit/rest` (v22) — GitHub API SDK
- `@prisma/client` (v5) — SQLite ORM
- `@aws-sdk/client-s3` (v3) — backup uploads to S3
- `node-cron` (v4) — scheduled jobs
- `recharts` (v3) — dashboard charts
- `tailwindcss` (v4) + `lucide-react` — UI styling and icons

### 3. Set up environment variables

```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your values (see [Environment Variables](#environment-variables) for the full reference). At minimum you need:

```env
GITHUB_PAT=ghp_your_personal_access_token
GITHUB_ORG=your-org-name
AUTH_GITHUB_ID=Ov23li_your_oauth_client_id
AUTH_GITHUB_SECRET=your_oauth_client_secret
AUTH_SECRET=any-random-string-for-jwt-signing
ALLOWED_GITHUB_USERS=your-github-username
DATABASE_URL=file:./prisma/dev.db
```

### 4. Generate Prisma client and create database

```bash
npx prisma generate       # Generate the TypeScript client from schema.prisma
npx prisma migrate dev    # Apply all migrations and create dev.db
```

### 5. Start the dev server

```bash
npm run dev
```

The app is now running at `http://localhost:3000`. You will land on the login page. Click "Continue with GitHub" to sign in.

### 6. Other useful commands

```bash
npm run lint              # ESLint (checks src/)
npm run typecheck         # tsc --noEmit
npm run test              # Vitest (run once)
npm run test:watch        # Vitest (watch mode)
npm run build             # Production build
```

### Common issues during setup

| Symptom | Cause | Fix |
|---------|-------|-----|
| OAuth redirects to 404 after GitHub login | Wrong `AUTH_GITHUB_ID` or callback URL mismatch | Verify the OAuth App callback is exactly `http://localhost:3000/api/auth/callback/github` |
| `MissingSecret` error on startup | `AUTH_SECRET` not set | Add `AUTH_SECRET=some-random-value` to `.env.local` |
| CSP errors in browser console | Normal in dev — the dev CSP allows `unsafe-eval` for hot reload | These do not appear in production builds |
| `Unable to open database file` | Prisma migrations not applied | Run `npx prisma migrate dev` |

---

## Project Structure

```
GitHub-Panel/
├── .github/workflows/      # CI pipeline
│   └── ci.yml              # PR checks: lint, typecheck, test, build
├── docs/                   # Documentation
├── prisma/
│   ├── schema.prisma       # Database schema (8 models)
│   └── migrations/         # Migration history
├── public/                 # Static assets
├── src/
│   ├── app/
│   │   ├── page.tsx        # Landing page (/)
│   │   ├── login/          # Login page (/login)
│   │   ├── (dashboard)/    # Authenticated pages (route group)
│   │   │   ├── dashboard/        # /dashboard — stats, charts, activity
│   │   │   ├── members/          # /members — org member list + detail
│   │   │   ├── teams/            # /teams — team list + detail
│   │   │   ├── repos/            # /repos — repo list + detail
│   │   │   ├── invitations/      # /invitations — pending org invites
│   │   │   ├── approvals/        # /approvals — approval queue
│   │   │   ├── audit/            # /audit — audit log viewer
│   │   │   ├── settings/         # /settings — approval rules, user roles
│   │   │   ├── notifications/    # /notifications — notification log
│   │   │   ├── security/         # /security — 2FA compliance
│   │   │   ├── collaborators/    # /collaborators — outside collaborators
│   │   │   ├── access-reviews/   # /access-reviews — periodic access review cycles
│   │   │   ├── snapshots/        # /snapshots — org state snapshots
│   │   │   ├── export/           # /export — CSV/JSON export
│   │   │   ├── bulk-actions/     # /bulk-actions — bulk operations
│   │   │   ├── onboarding/       # /onboarding — new member flow
│   │   │   ├── offboarding/      # /offboarding — member removal flow
│   │   │   └── about/            # /about — system info
│   │   └── api/                  # API routes (grouped by feature)
│   │       ├── auth/             # NextAuth handlers
│   │       ├── members/          # Member CRUD
│   │       ├── teams/            # Team CRUD
│   │       ├── repos/            # Repo management
│   │       ├── invitations/      # Invitation management
│   │       ├── approvals/        # Approval workflow
│   │       ├── audit/            # Audit log queries
│   │       ├── settings/         # Panel settings
│   │       ├── panel-users/      # User role management
│   │       ├── notifications/    # Notification log
│   │       ├── security/         # 2FA compliance
│   │       ├── collaborators/    # Outside collaborators
│   │       ├── access-reviews/   # Access review cycles
│   │       ├── snapshots/        # Org snapshots
│   │       ├── export/           # Data export
│   │       ├── bulk/             # Bulk operations
│   │       ├── backup/           # Database backup
│   │       ├── dashboard/        # Dashboard stats
│   │       ├── search/           # Global search
│   │       ├── org/              # Org metadata
│   │       ├── me/               # Current user info
│   │       ├── offboard/         # Offboarding
│   │       └── templates/        # Repo templates
│   ├── components/               # React UI components
│   │   ├── ui/                   # shadcn/ui primitives (Button, Card, etc.)
│   │   ├── Sidebar.tsx           # Main navigation sidebar
│   │   ├── MemberTable.tsx       # Member list table
│   │   ├── RepoTable.tsx         # Repo list table
│   │   ├── AuditLogTable.tsx     # Audit log table with filters
│   │   ├── CommandPalette.tsx    # Cmd+K search palette
│   │   ├── ActivityCharts.tsx    # Dashboard charts (Recharts)
│   │   └── ...                   # ConfirmDialog, Toast, Pagination, etc.
│   ├── hooks/
│   │   ├── usePolling.ts         # Auto-refresh hook with configurable interval
│   │   └── useUnsavedWarning.ts  # Warn before leaving with unsaved changes
│   ├── lib/                      # Core business logic (server-only)
│   │   ├── github.ts             # Octokit wrapper (safeGitHubCall, all GitHub operations)
│   │   ├── auth.ts               # NextAuth config (GitHub provider, JWT, callbacks)
│   │   ├── roles.ts              # RBAC: getUserRole, meetsMinRole, org role cache
│   │   ├── safety.ts             # Hard safety constraints (no owner removal, no admin grant)
│   │   ├── session.ts            # getAuthenticatedSession, assertMinRole
│   │   ├── approvals.ts          # Approval workflow logic
│   │   ├── audit.ts              # Audit logging (logAction, logSensitiveRead)
│   │   ├── notify.ts             # Discord webhook notifications
│   │   ├── backup.ts             # SQLite backup to S3
│   │   ├── reports.ts            # Weekly report generation
│   │   ├── pat-health.ts         # PAT expiry and scope checking
│   │   ├── export.ts             # CSV/JSON export with formula injection protection
│   │   ├── rate-limit.ts         # Per-user sliding window rate limiter
│   │   ├── api-error.ts          # safeJson, apiError helpers
│   │   ├── settings.ts           # PanelSettings read/write
│   │   ├── action-labels.ts      # Human-readable action names
│   │   ├── db.ts                 # Prisma client singleton
│   │   └── utils.ts              # Utility functions (cn, etc.)
│   ├── middleware.ts             # Security headers, IP rate limiting, auth redirect
│   ├── instrumentation.ts       # Cron job registration (runs on server start)
│   └── types/                   # TypeScript type extensions
├── Dockerfile                   # 3-stage build (deps -> builder -> runner)
├── docker-compose.yml           # Local development with Docker
├── docker-compose.prod.yml      # Production deployment
├── entrypoint.sh                # Container startup (validate env, migrate, start)
├── package.json                 # Dependencies and scripts
└── .env.local.example           # Template for local environment variables
```

---

## Environment Variables

### Required

| Name | Type | Where to Get It | Example |
|------|------|----------------|---------|
| `GITHUB_PAT` | Secret | GitHub > Settings > Developer settings > Personal access tokens (classic). Scopes: `admin:org`, `repo`, `read:org`. | `ghp_abc123...` |
| `GITHUB_ORG` | String | Your GitHub organization's login name (from the URL). | `your-org-name` |
| `AUTH_GITHUB_ID` | Secret | GitHub > Settings > Developer settings > OAuth Apps > your app's Client ID. | `Ov23li_abc123` |
| `AUTH_GITHUB_SECRET` | Secret | Same OAuth App page > Client Secret (generate one). | `abcdef123456...` |
| `AUTH_SECRET` | Secret | Generate with `openssl rand -base64 32`. Used to sign JWTs. | `K7x2m...` |
| `ALLOWED_GITHUB_USERS` | String | Comma-separated GitHub usernames who can log in to the panel. | `alice,bob,carol` |
| `DATABASE_URL` | String | Prisma connection string. Dev: `file:./prisma/dev.db`. Prod: `file:/data/panel.db`. | `file:./prisma/dev.db` |

### Optional — User Management

| Name | Type | Where to Get It | Example |
|------|------|----------------|---------|
| `AUTO_ADMIN_USERS` | String | Comma-separated usernames that get the `admin` role on first login. Others default to `viewer`. | `alice,bob` |

### Optional — Notifications

| Name | Type | Where to Get It | Example |
|------|------|----------------|---------|
| `NOTIFY_WEBHOOK_URL` | Secret | Discord > Server Settings > Integrations > Webhooks > Copy Webhook URL. | `https://discord.com/api/webhooks/123/abc` |

### Optional — Backups

| Name | Type | Where to Get It | Example |
|------|------|----------------|---------|
| `BACKUP_S3_BUCKET` | String | AWS S3 bucket name. Create one in the AWS console. | `my-panel-backups` |
| `AWS_REGION` | String | AWS region for the S3 bucket. Defaults to `eu-central-1`. | `eu-central-1` |

Note: backup authentication uses environment credentials (`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY`), or any credential your host's AWS credential chain provides (e.g. an instance role).

### Optional — PAT Monitoring

| Name | Type | Where to Get It | Example |
|------|------|----------------|---------|
| `PAT_CREATED_AT` | String | ISO date when the PAT was created. Used as fallback if GitHub does not report token expiry. | `2025-01-15T00:00:00Z` |
| `PAT_MAX_AGE_DAYS` | String | Maximum age in days before warning. Defaults to `90`. | `90` |

### Optional — Public UI

| Name | Type | Where to Get It | Example |
|------|------|----------------|---------|
| `NEXT_PUBLIC_GITHUB_ORG` | String | Same as `GITHUB_ORG`. Exposed to the browser for login page org name display and GitHub links. | `your-org-name` |

---

## Database

### Engine

SQLite via Prisma ORM. The database is a single file:
- **Development:** `file:./prisma/dev.db` (relative to project root)
- **Production:** `file:/data/panel.db` (Docker volume mounted at `/data`)

### Models

The schema (`prisma/schema.prisma`) defines 8 models:

| Model | Purpose |
|-------|---------|
| `PanelUser` | Tracks who has logged into the panel. Stores `githubUsername`, `role` (viewer/admin), `active` flag, and `lastLoginAt`. |
| `AuditLog` | Every panel action is logged here: `action`, `target`, `status` (success/failed/pending_approval), `details` JSON, linked to `PanelUser`. |
| `PendingApproval` | Queue of actions waiting for review. Stores `action`, `target`, `details`, `requestedBy`, `status` (pending/approved/rejected), `reviewedBy`. |
| `PanelSettings` | Key-value store for panel configuration (e.g., `approval_required_actions`, `backup_enabled`, `report_enabled`). |
| `NotificationLog` | Record of every Discord notification attempt: `action`, `target`, `message`, `status` (sent/failed/skipped), `error`. |
| `OrgSnapshot` | Point-in-time snapshots of org state (members, teams, repos) stored as a JSON blob in `data`. |
| `AccessReviewCycle` | Periodic access review campaigns. `status` is open/completed/cancelled. Contains related entries. |
| `AccessReviewEntry` | Individual entries within a review cycle: `username`, `decision` (pending/confirmed/revoked), `reviewedBy`, `notes`. |

### Common commands

```bash
# Generate Prisma client (after schema changes)
npx prisma generate

# Create and apply a new migration (development only)
npx prisma migrate dev --name describe_your_change

# Apply existing migrations (production / CI)
npx prisma migrate deploy

# Reset database (drops all data, re-applies migrations)
npx prisma migrate reset

# Open Prisma Studio (GUI database browser)
npx prisma studio
```

### Production notes

The entrypoint script (`entrypoint.sh`) runs `npx prisma migrate deploy` automatically on every container start, so migrations are applied before the app starts.

---

## Authentication Flow

The app enforces its own GitHub OAuth gate, and you can optionally layer an edge gate in front for defense in depth.

### Gate 1 (optional): Edge auth gate

You can put an identity-aware proxy in front of the app — e.g. Cloudflare Zero Trust Access, an OAuth2 proxy, or a load balancer's built-in auth — so users authenticate at the edge before they reach the app server. This is configured outside the app and is transparent to the app code.

### Gate 2: NextAuth GitHub OAuth (app-level)

1. User visits the panel and is redirected to `/login`.
2. User clicks "Continue with GitHub" which triggers NextAuth's GitHub provider.
3. GitHub redirects back to `/api/auth/callback/github` with an auth code.
4. The `signIn` callback in `src/lib/auth.ts` runs:
   - Checks if the user's GitHub username (lowercased) is in the `ALLOWED_GITHUB_USERS` list. If not, login is denied.
   - Upserts a `PanelUser` record in the database. New users get the `admin` role if their username is in `AUTO_ADMIN_USERS`, otherwise `viewer`.
   - Updates `lastLoginAt`.
   - Pre-caches the user's GitHub org role (admin or member) for RBAC.
5. A JWT session is created (8-hour max age). The JWT contains `githubUsername` and `panelUserId`.
6. The middleware (`src/middleware.ts`) protects all routes except `/`, `/login`, and `/api/auth/*` by checking for a valid JWT. Unauthenticated requests are redirected to `/login`.

### Session details

- Strategy: JWT (no server-side sessions)
- Max age: 8 hours
- Custom pages: sign-in at `/login`, errors at `/login`

---

## RBAC (Roles)

### Role hierarchy

```
Owner > Admin > Viewer
```

Role resolution logic (in `src/lib/roles.ts`):

1. Check GitHub org membership via API. If the user is a GitHub **org admin**, their panel role is always `owner` regardless of the database value. This is cached for 1 minute.
2. If not an org admin, check the `PanelUser.role` field in the database:
   - `viewer` maps to panel role `viewer`
   - `admin` (or any other value) maps to panel role `admin`

### What each role can do

| Action | Owner | Admin | Viewer |
|--------|:-----:|:-----:|:------:|
| View dashboard, members, teams, repos, audit log | Yes | Yes | Yes |
| Invite/remove members | Yes | Yes (may need approval) | No |
| Create/delete teams | Yes | Yes (may need approval) | No |
| Manage team members and repos | Yes | Yes (may need approval) | No |
| Change repo visibility | Yes | Via approval | No |
| Grant repo `admin` permission | Yes | No (max is `maintain`) | No |
| Approve/reject requests | Yes (not own) | Yes (not own) | No |
| Change approval settings | Yes | No (read-only) | No |
| Manage panel user roles | Yes | No | No |
| Enable/disable backups, reports | Yes | No | No |

### How roles are checked in API routes

Every API route uses `getAuthenticatedSession()` from `src/lib/session.ts`, which:
1. Validates the JWT
2. Checks the user is still `active` in the database
3. Applies per-user rate limiting (60 requests/minute)
4. Resolves the user's role via `getUserRole()`

Then the route calls `assertMinRole(userRole, "admin")` (or `"owner"`) to enforce the minimum required role. If the check fails, a 403 response is returned.

---

## Key Features -- How They Work

### Member Management

**What it does:** List, invite, and remove GitHub org members. View detailed access maps per member.

**Key files:** `src/lib/github.ts` (listMembers, inviteMember, removeMember), `src/app/api/members/`, `src/app/(dashboard)/members/`

**API endpoints:**
- `GET /api/members` — list all org members with roles
- `POST /api/members` — invite member(s) by username
- `DELETE /api/members/[username]` — remove a member
- `GET /api/members/[username]` — member detail (teams, repo access)

**Safety:** Cannot remove a GitHub org admin (owner). Checked by `assertNotRemovingOwner()` in `src/lib/safety.ts`.

---

### Team Management

**What it does:** Create, delete, and manage teams. Add/remove team members and team repo access. Supports team hierarchy display.

**Key files:** `src/lib/github.ts` (listTeams, createTeam, deleteTeam, addTeamMember, removeTeamMember, addTeamRepo, removeTeamRepo), `src/app/api/teams/`, `src/app/(dashboard)/teams/`

**API endpoints:**
- `GET /api/teams` — list all teams
- `POST /api/teams` — create a team
- `DELETE /api/teams/[slug]` — delete a team
- `GET /api/teams/[slug]/members` — list team members
- `POST /api/teams/[slug]/members` — add member to team
- `DELETE /api/teams/[slug]/members/[username]` — remove member from team
- `GET /api/teams/[slug]/repos` — list team repos
- `POST /api/teams/[slug]/repos` — add repo to team
- `DELETE /api/teams/[slug]/repos/[name]` — remove repo from team

---

### Repo Management

**What it does:** Browse repos, manage team access, manage direct collaborators, toggle visibility (public/private), archive/unarchive. Supports repo creation from templates and branch protection rules.

**Key files:** `src/lib/github.ts`, `src/app/api/repos/`, `src/app/(dashboard)/repos/`

**API endpoints:**
- `GET /api/repos` — list all repos
- `GET /api/repos/[name]` — repo detail (teams, collaborators)
- `PATCH /api/repos/[name]` — update visibility, archive status
- `GET /api/repos/[name]/branches/[branch]` — branch protection rules
- `PUT /api/repos/[name]/branches/[branch]` — update branch protection
- `POST /api/templates` — create repo from template

**Safety:** Only owners can grant `admin` permission on repos. Admins are limited to `pull`, `triage`, `push`, `maintain`. Enforced by `assertRepoPermissionAllowed()` in `src/lib/safety.ts`.

---

### Approval Workflow

**What it does:** Certain actions can require approval before execution. When enabled, the action goes into a pending queue. A different admin or owner must approve or reject it.

**Key files:** `src/lib/approvals.ts`, `src/app/api/approvals/`, `src/app/(dashboard)/approvals/`

**API endpoints:**
- `GET /api/approvals` — list approvals (filterable by status)
- `POST /api/approvals/[id]` — approve or reject (body: `{ action: "approve" | "reject" }`)

**Configuration:**
- Default actions requiring approval: `remove_member`, `delete_team`, `update_repo`
- Owners can change which actions require approval on the Settings page
- Setting is stored as `approval_required_actions` in `PanelSettings`

**Rules:**
- You cannot approve or reject your own request (self-approval blocked)
- Duplicate pending approvals for the same action+target are rejected
- On approval, the GitHub API action executes immediately
- If the API call fails after approval, the status is marked as "failed"

---

### Audit Logging

**What it does:** Every action performed through the panel is logged to the `AuditLog` table with the action type, target, status, optional details JSON, and the panel user who performed it.

**Key files:** `src/lib/audit.ts` (logAction, logSensitiveRead, getAuditLogs), `src/app/api/audit/`, `src/app/(dashboard)/audit/`

**API endpoints:**
- `GET /api/audit` — query audit logs with filters (action, target, date range, pagination)

**Details:**
- `logAction()` is called in every mutation API route
- `logSensitiveRead()` is fire-and-forget (non-blocking) for auditing read access to sensitive data
- Status values: `success`, `failed`, `pending_approval`

---

### Discord Notifications

**What it does:** Sends webhook notifications to a Discord channel when panel actions occur (approvals requested, actions completed, PAT warnings, weekly reports).

**Key files:** `src/lib/notify.ts`

**Configuration:** Set `NOTIFY_WEBHOOK_URL` to a Discord webhook URL. If not set, notifications are logged as "skipped" in the `NotificationLog` table.

**How it works:**
1. `notifyOwner()` is called after actions (invites, removals, approvals, etc.)
2. Message is formatted as Discord markdown with action, target, and details
3. Markdown characters are escaped to prevent formatting issues
4. Webhook is called via `fetch()` POST
5. Result is logged to `NotificationLog` (sent/failed/skipped)
6. Failures are logged but do not block the original action

---

### Scheduled Reports

**What it does:** Generates a weekly summary of org activity and sends it to Discord.

**Key files:** `src/lib/reports.ts`, `src/instrumentation.ts`

**Schedule:** Every Monday at 9:00 AM (server time).

**How to enable:**
1. Set `NOTIFY_WEBHOOK_URL` in environment (or configure a per-report webhook in Settings)
2. Go to Settings and enable "Weekly Reports" (sets `report_enabled` = `true` in `PanelSettings`)

**Report contents:**
- New members invited (last 7 days)
- Members removed
- Permission changes
- Pending approval count

---

### Database Backups

**What it does:** Creates a safe SQLite backup using `sqlite3 .backup` command and uploads it to an S3 bucket.

**Key files:** `src/lib/backup.ts`, `src/instrumentation.ts`

**Schedule:** Every day at 3:00 AM (server time).

**How to enable:**
1. Set `BACKUP_S3_BUCKET` and `AWS_REGION` in environment variables
2. Provide AWS credentials to the container (`AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` env vars, or any credential chain your host provides)
3. Go to Settings and enable "Automated Backups" (sets `backup_enabled` = `true` in `PanelSettings`)

**Prerequisites:**
- The Docker image includes `sqlite` CLI (installed via `apk add --no-cache sqlite`)
- The `@aws-sdk/client-s3` package is bundled in the Docker image
- An IAM user or instance profile with `s3:PutObject` on the target bucket

**S3 key format:** `backups/gitpanel-backup-YYYY-MM-DD.db`

---

### 2FA Compliance

**What it does:** Shows which org members have two-factor authentication enabled and flags non-compliant users.

**Key files:** `src/app/api/security/`, `src/app/(dashboard)/security/`

**API endpoints:**
- `GET /api/security` — returns 2FA compliance data for all members

---

### Stale Access Detection

**What it does:** Identifies org members who have not had recent GitHub activity, helping detect dormant accounts that may need access review.

**Key files:** `src/lib/github.ts` (getUserActivity), `src/app/api/members/[username]/`

---

### Access Reviews

**What it does:** Create periodic access review cycles. Each cycle lists all org members. Reviewers go through each entry and mark it as "confirmed" (keep access) or "revoked" (remove access).

**Key files:** `src/app/api/access-reviews/`, `src/app/(dashboard)/access-reviews/`

**Database models:** `AccessReviewCycle` and `AccessReviewEntry`

**API endpoints:**
- `GET /api/access-reviews` — list review cycles
- `POST /api/access-reviews` — create a new cycle
- `GET /api/access-reviews/[id]/entries` — list entries for a cycle
- `PATCH /api/access-reviews/[id]/entries` — update entry decisions

---

### Outside Collaborators

**What it does:** Lists external collaborators (non-org-members) who have direct access to org repos. Allows adding and removing outside collaborators.

**Key files:** `src/app/api/collaborators/`, `src/app/(dashboard)/collaborators/`

**API endpoints:**
- `GET /api/collaborators` — list all outside collaborators
- `POST /api/collaborators` — add an outside collaborator to a repo
- `DELETE /api/collaborators` — remove an outside collaborator

---

### Export (CSV/JSON)

**What it does:** Export org data (members, teams, repos, audit log) as CSV or JSON files. Supports optional activity data enrichment for member exports.

**Key files:** `src/lib/export.ts`, `src/app/api/export/`

**API endpoints:**
- `GET /api/export?type=members&format=csv` — export members
- `GET /api/export?type=teams&format=json` — export teams
- `GET /api/export?type=repos&format=csv` — export repos
- `GET /api/export?type=audit&format=csv` — export audit log

**Security:** CSV output is protected against formula injection. Values starting with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed with a single quote.

---

### Snapshots

**What it does:** Capture a point-in-time snapshot of the org's state (members, teams, repos) as a JSON blob. Useful for before/after comparisons around major changes.

**Key files:** `src/app/api/snapshots/`, `src/app/(dashboard)/snapshots/`

**Database model:** `OrgSnapshot` — stores the snapshot name, JSON data, creator, and timestamp.

---

### PAT Health Monitoring

**What it does:** Monitors the GitHub PAT's validity, scopes, and expiration. Sends Discord alerts when the PAT is near expiry or expired.

**Key files:** `src/lib/pat-health.ts`, `src/instrumentation.ts`

**Schedule:** Every day at 8:00 AM (server time). Runs automatically, no Settings toggle needed.

**How it works:**
1. Calls GitHub API with the PAT to verify it is still valid
2. Reads `x-oauth-scopes` header to check which scopes are granted
3. Reads `github-authentication-token-expiration` header for expiry date
4. Falls back to `PAT_CREATED_AT` + `PAT_MAX_AGE_DAYS` if no GitHub expiry header
5. Warning levels: `ok`, `warning` (<=14 days), `critical` (<=7 days), `expired` (<=0 days)
6. Sends a Discord notification if warning level is `warning`, `critical`, or `expired`

---

## Docker Build

The `Dockerfile` uses a 3-stage build:

### Stage 1: `deps` (dependency installation)

```dockerfile
FROM node:24-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
```

Installs all dependencies in isolation. `--ignore-scripts` prevents running postinstall scripts for security.

### Stage 2: `builder` (application build)

```dockerfile
FROM node:24-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY prisma ./prisma/
RUN npx prisma generate
COPY . .
RUN npm run build
```

Generates the Prisma client, then runs `next build` which produces a standalone output in `.next/standalone`.

### Stage 3: `runner` (production image)

```dockerfile
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN apk add --no-cache sqlite
```

The final image includes only what is needed at runtime:

| What is copied | Why |
|----------------|-----|
| `.next/standalone` | The self-contained Next.js server (includes `server.js`) |
| `.next/static` | Static assets (JS, CSS) |
| `public/` | Public assets (favicon, etc.) |
| `prisma/` | Schema and migration files (for `prisma migrate deploy`) |
| `node_modules/.prisma` + `node_modules/@prisma` | Prisma client runtime |
| `node_modules/@aws-sdk` + `node_modules/@smithy` | S3 backup support (not included in standalone bundle) |
| `node_modules/node-cron` | Cron job scheduler (not included in standalone bundle) |
| `node_modules/uuid` | UUID generation (dependency of AWS SDK) |
| `entrypoint.sh` | Container startup script |

The image runs as a non-root user (`nextjs`, UID 1001) and includes a health check that pings `http://localhost:3000/` every 30 seconds.

### Build locally with Docker Compose

```bash
docker compose up --build
```

This uses `docker-compose.yml` which:
- Builds from the local Dockerfile
- Maps port 3000:3000
- Loads env from `.env.local`
- Mounts a `panel-data` volume at `/data` for the SQLite database

---

## CI/CD Pipeline

### `ci.yml` — Pull Request Checks

**Trigger:** Pull requests targeting `main`.

**Steps:**
1. Checkout code
2. Setup Node.js 24 with npm cache
3. `npm ci` — install dependencies
4. `npx prisma generate` — generate Prisma client
5. `npm run lint` — ESLint on `src/`
6. `npx tsc --noEmit` — TypeScript type checking
7. `npm test` — Vitest test suite
8. `npm run build` — verify production build succeeds

### Deploying

This repo does **not** bundle a deploy workflow — bring your own. A typical pipeline:

1. **Build & push an image** — build from the `Dockerfile` and push to a registry your host can pull from (e.g. GHCR). Tag with the commit SHA and `latest`.
2. **Pull & run on your host** — pull the image and run it via `docker-compose.prod.yml`.
3. **Deliver secrets** — provide the required env vars at runtime (see [GitHub Secrets / CI](#cicd-secrets) below and [Environment Variables](#environment-variables)).
4. **Migrations run automatically** — the entrypoint runs `prisma migrate deploy` on start.

You can wire this into GitHub Actions, any CI system, or run it by hand. Pin third-party GitHub Actions to full commit SHAs, keep deploy credentials in your CI provider's secret store, and prefer short-lived / OIDC credentials over long-lived keys.

---

## CI/CD Secrets

The bundled `ci.yml` needs no extra secrets — `GITHUB_TOKEN` is provided automatically.

If you add your own deploy pipeline, the secrets it needs depend on your target (registry credentials, host SSH key/host, or a cloud provider's OIDC role / parameter-store access). Store them in **Settings → Secrets and variables → Actions** and reference them from your workflow. Never commit secrets to the repo.

---

## Production Deployment

### Host requirements

- Docker and Docker Compose v2 installed
- A way to pull your image (registry access) and reach the host
- TLS terminated in front of the container (reverse proxy, load balancer, or an edge service)

### Example file paths on the host

| Path | Purpose |
|------|---------|
| working dir | Wherever you keep `docker-compose.prod.yml` |
| `/dev/shm/panel.env` | Environment secrets file (RAM-only tmpfs, never on disk) |
| `/opt/panel-data/` | Persistent volume for the SQLite database (`panel.db`) |

### How secrets reach the host

Inject configuration at runtime rather than baking it into the image. Common approaches:

- Your orchestrator's secret store, or a managed parameter store (AWS SSM, GCP Secret Manager, HashiCorp Vault, …)
- Writing the values to a RAM-backed file such as `/dev/shm/panel.env` (tmpfs — never touches disk) that the container reads via `env_file`

### How the app starts

The `entrypoint.sh` script runs when the container starts:

1. **Validate secrets** — checks that all 7 required env vars are set (`GITHUB_PAT`, `GITHUB_ORG`, `AUTH_SECRET`, `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET`, `ALLOWED_GITHUB_USERS`, `DATABASE_URL`). Exits with error if any are missing.
2. **Run migrations** — `npx prisma migrate deploy` applies any pending migrations to the SQLite database.
3. **Start the app** — `exec node server.js` starts the Next.js standalone server on port 3000.

### Production compose file

`docker-compose.prod.yml` pulls your published image, maps port 80:3000, loads env from `/dev/shm/panel.env`, and mounts `/opt/panel-data` as the `/data` volume.

---

## Cron Jobs

Cron jobs are registered in `src/instrumentation.ts` using the `node-cron` library. They only run when `NEXT_RUNTIME === "nodejs"` (not during build or in edge runtime).

| Job | Schedule | What It Does | How to Enable |
|-----|----------|-------------|---------------|
| **Weekly Report** | Every Monday at 9:00 AM | Summarizes the past 7 days of activity (invites, removals, permission changes, pending approvals) and sends it to Discord. | Set `NOTIFY_WEBHOOK_URL` env var AND enable `report_enabled` in Settings. |
| **Daily Backup** | Every day at 3:00 AM | Creates a SQLite `.backup` dump and uploads to S3. | Set `BACKUP_S3_BUCKET` env var AND enable `backup_enabled` in Settings. Also needs AWS credentials. |
| **PAT Health Check** | Every day at 8:00 AM | Checks PAT validity, scopes, and expiration. Sends Discord alert if expiring soon or expired. | Automatic — runs as long as `GITHUB_PAT` is set. Sends alerts only if `NOTIFY_WEBHOOK_URL` is configured. |

---

## Security Hardening

### Security headers (set in `src/middleware.ts`)

| Header | Value |
|--------|-------|
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `X-XSS-Protection` | `1; mode=block` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |

### Content Security Policy

**Production:**
```
default-src 'self';
script-src 'self' 'unsafe-inline';
style-src 'self' 'unsafe-inline';
img-src 'self' https://avatars.githubusercontent.com data:;
connect-src 'self';
frame-ancestors 'none';
base-uri 'self';
form-action 'self'
```

**Development:** Adds `'unsafe-eval'` to `script-src` (for hot reload) and `ws://localhost:*` to `connect-src` (for WebSocket HMR).

### Rate limiting

Two layers of rate limiting:

1. **Per-IP rate limiting** (middleware, `src/middleware.ts`): 20 requests per minute on login and OAuth routes. Protects against brute-force login attempts. Disabled in development mode.

2. **Per-user rate limiting** (API routes, `src/lib/rate-limit.ts`): 60 requests per minute per authenticated user ID. Applied in `getAuthenticatedSession()` before any API logic runs.

Both use in-memory sliding window counters that clean up every 5 minutes.

### Origin validation

Non-GET/HEAD requests are checked for origin header match against the host header. Cross-origin mutation requests are rejected with 403. Disabled in development mode.

### Safe JSON parsing

All API routes use `safeJson()` from `src/lib/api-error.ts` to parse request bodies. Returns a 400 error on invalid JSON instead of throwing.

### Error sanitization

- `apiError()` in `src/lib/api-error.ts` ensures internal error details are not leaked to clients. Only `SafetyError` messages (which are written by the codebase) are returned verbatim.
- `safeGitHubCall()` in `src/lib/github.ts` redacts the PAT from any error messages using regex replacement: `ghp_[a-zA-Z0-9]+` becomes `ghp_***REDACTED***`.
- The GitHub client (`getOctokit()`) throws if called from the browser (`typeof window !== "undefined"`).

### Input validation

- Repo permissions are validated against an allowlist: `pull`, `triage`, `push`, `maintain`, `admin`
- Non-owner users cannot grant `admin` repo permission
- Org owners cannot be removed through the panel
- Members cannot be promoted to org owner through the panel
- Duplicate pending approvals are blocked
- Self-approval of own requests is blocked

### CSV formula injection protection

The `escapeCsv()` function in `src/lib/export.ts` prefixes values starting with `=`, `+`, `-`, `@`, tab, or carriage return with a single quote to prevent spreadsheet formula injection.

---

## Troubleshooting

### Local development

| Problem | Cause | Solution |
|---------|-------|----------|
| `Unable to open database file` | SQLite database not created | Run `npx prisma migrate dev` |
| OAuth returns `AccessDenied` or "Login denied" | Username not in allowed list | Add your GitHub username to `ALLOWED_GITHUB_USERS` in `.env.local` (lowercase) |
| `MissingSecret` error | `AUTH_SECRET` not set | Add `AUTH_SECRET=any-random-string` to `.env.local` |
| Hydration errors in browser | Stale Next.js cache | Delete `.next/` directory and restart: `rm -rf .next && npm run dev` |
| Rate limit 429 on API calls | Hit 60 req/min per-user limit | Wait 1 minute. In development, restart the dev server to clear the in-memory counter |
| CSP errors in browser console | Expected in dev mode | These are safe to ignore locally. Production CSP is stricter and should not produce errors |

### CI/CD and deployment

| Problem | Cause | Solution |
|---------|-------|----------|
| Image pull fails on the host | Registry auth missing or expired | Re-authenticate the host to your registry (e.g. `docker login`) with valid credentials |
| Container exits immediately | Missing required env var | Check container logs: `docker logs <container>`. The entrypoint validates all required vars |

### Production runtime

| Problem | Cause | Solution |
|---------|-------|----------|
| Backup `NoCredentialsError` | AWS credentials not available | Provide `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` to the container, or use a host credential chain (e.g. an instance role) |
| Backup does not run | Not enabled | Enable `backup_enabled` in Settings AND set `BACKUP_S3_BUCKET` env var |
| Weekly report not sending | Not enabled | Enable `report_enabled` in Settings AND set `NOTIFY_WEBHOOK_URL` env var |
| PAT health shows "unknown" | `GITHUB_PAT` not set or invalid | Check the PAT is valid by testing with `curl -H "Authorization: token ghp_..." https://api.github.com/user` |
| "Account deactivated" error | Owner set the user's `active` flag to false | Have an owner re-enable the account in Settings > Panel Users |
| "Cannot approve your own request" | Self-approval is blocked | Ask a different admin or owner to review the request |
| Permissions show wrong level | Stale cache | Hard refresh the page (Cmd+Shift+R). The org role cache has a 1-minute TTL |
