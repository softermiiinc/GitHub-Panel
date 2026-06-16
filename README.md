# GitPanel

Self-hosted panel for managing a GitHub organization. Delegate member, team, and repository access management to non-owner admins through a modern web UI — with role-based access control, configurable approval workflows, and full audit logging.

[![License: MIT](https://img.shields.io/badge/License-MIT-EF9F27.svg)](LICENSE)

## Screenshots

<p align="center">
  <img src="docs/screenshots/hero.gif" alt="GitPanel — dashboard and approval flow" width="100%" />
</p>

| Dashboard | 2FA Compliance |
| :---: | :---: |
| <img src="docs/screenshots/dashboard.png" alt="Dashboard with stat cards and activity charts" width="100%" /> | <img src="docs/screenshots/2fa-compliance.png" alt="2FA compliance dashboard" width="100%" /> |
| **Audit Log** | **Offboarding** |
| <img src="docs/screenshots/audit-log.png" alt="Filterable audit log" width="100%" /> | <img src="docs/screenshots/offboarding.png" alt="One-click offboarding workflow" width="100%" /> |

## Features

**Organization Management**
- **Members** — invite (bulk), remove, view activity, access map with team inheritance
- **Teams** — CRUD, parent/child hierarchy, membership, repo access
- **Repos** — create (with templates), collaborators, team access, visibility, archive
- **Invitations** — view and cancel pending org invitations
- **Outside Collaborators** — org-wide list, bulk remove

**Security & Compliance**
- **2FA Dashboard** — compliance percentage, non-compliant members, enforce toggle
- **Stale Access Detection** — inactive users (by panel login) and repos (by push date)
- **Branch Protection** — view/edit rules per branch (reviews, status checks, force push, etc.)
- **Access Reviews** — periodic review cycles with confirm/revoke per member
- **PAT Health Monitoring** — expiry tracking, dashboard warnings, daily Discord alerts

**Workflows**
- **Approvals** — configurable queue for sensitive actions (self-approval blocked)
- **Onboarding** — template-based team assignment for new hires
- **Offboarding** — one-click removal from all teams, repos, and org
- **Bulk Actions** — batch operations (100 item limit)

**Reports & Notifications**
- **Audit Log** — every action logged with filters (action, target, date range)
- **Export** — CSV/JSON for members, teams, repos, access matrix, audit (formula injection protected)
- **Snapshots** — save and compare org state over time
- **Notifications** — Discord webhooks with delivery log and retry
- **Scheduled Reports** — weekly org health summary via internal cron

**System**
- **RBAC** — Owner (GitHub org admin, auto-detected), Admin, Viewer
- **Database Backup** — manual download + opt-in daily S3 backups
- **Dashboard** — customizable widgets, auto-refresh polling (opt-in)
- **Global Search** — Cmd+K command palette
- **Keyboard Shortcuts** — `g+m/t/r/a/s/n` chord navigation
- **Dark Mode** — system preference + manual toggle
- **Permission Diff** — before/after confirmation on permission changes
- **Member Autocomplete** — typeahead search when adding members

## Tech Stack

- **Next.js 16** (App Router) + TypeScript
- **Prisma** + SQLite
- **NextAuth v5** with GitHub OAuth (JWT, 8hr max)
- **Octokit** (`@octokit/rest`) for GitHub API
- **Tailwind CSS v4** + Recharts
- **node-cron** for scheduled reports + backups
- **@aws-sdk/client-s3** for automated backups
- **Docker** multi-stage build, non-root user

## Quick Start

```bash
npm ci
cp .env.local.example .env.local    # Fill in your values
npx prisma generate
npx prisma migrate dev
npm run dev                          # http://localhost:3000
```

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GITHUB_PAT` | Yes | GitHub PAT with `admin:org` + `repo` scopes |
| `GITHUB_ORG` | Yes | GitHub organization name |
| `AUTH_GITHUB_ID` | Yes | GitHub OAuth App client ID |
| `AUTH_GITHUB_SECRET` | Yes | GitHub OAuth App client secret |
| `AUTH_SECRET` | Yes | NextAuth session signing secret |
| `ALLOWED_GITHUB_USERS` | Yes | Comma-separated GitHub usernames allowed to log in |
| `AUTO_ADMIN_USERS` | No | Users who get admin role on first login (others default to viewer) |
| `DATABASE_URL` | Yes | SQLite path (`file:./prisma/dev.db` for local) |
| `NOTIFY_WEBHOOK_URL` | No | Discord webhook URL for notifications |
| `BACKUP_S3_BUCKET` | No | S3 bucket for automated daily backups |
| `AWS_REGION` | No | AWS region for S3 backups (default: `eu-central-1`) |
| `NEXT_PUBLIC_GITHUB_ORG` | No | Org name shown on login page and GitHub links |
| `PAT_CREATED_AT` | No | ISO date when PAT was created (fallback for expiry tracking) |
| `PAT_MAX_AGE_DAYS` | No | Max PAT age in days before warning (default: 90) |

Owner is detected automatically from GitHub org admin role — no env var needed.

## Scripts

```bash
npm run dev              # Dev server
npm run build            # Production build
npm run lint             # ESLint
npm run typecheck        # TypeScript check
npm test                 # Vitest (73 tests)
npm run prisma:generate  # Generate Prisma client
npm run prisma:migrate   # Run migrations (dev)
```

## Architecture

```
Browser → (optional) edge auth gate — e.g. Cloudflare Zero Trust Access
        → Next.js (Docker, any container host)
        → GitHub API (PAT via env, e.g. /dev/shm tmpfs)
        → SQLite (Prisma, Docker volume)
        → S3 (optional daily backups)
```

## Security

- **RBAC** — Owner/Admin/Viewer, owner verified via GitHub API (tamper-proof)
- **HSTS** — Strict-Transport-Security with 1-year max-age
- **Origin validation** — cross-origin mutation requests rejected in production
- **IP rate limiting** — 20 req/min on auth routes, 60 req/min per authenticated user
- **Session revocation** — deactivated users blocked immediately
- **Error sanitization** — internal errors never leak to client, safeJson on all routes
- **CSP** — frame-ancestors none, base-uri self, form-action self
- **Cross-Origin headers** — COOP and CORP set to same-origin
- **Safety constraints** — no owner removal, no admin grants by non-owners
- **PAT monitoring** — expiry warnings on dashboard + daily Discord alerts
- **Audit trail** — all writes + sensitive reads logged
- **CSV protection** — formula injection prevention on exports
- **Secrets** — injected at runtime as env vars; deliver via a RAM-backed file (/dev/shm) so they never touch disk

## Docker

```bash
docker compose up --build                           # Local
docker compose -f docker-compose.prod.yml up -d     # Production
```

## Background Jobs

| Schedule | Job | Default |
|----------|-----|---------|
| Monday 9AM | Weekly org health report to Discord | opt-in |
| Daily 3AM | SQLite backup to S3 | opt-in |
| Daily 8AM | PAT expiry check + Discord alert | automatic |

## CI/CD

- **ci.yml** — PR: lint, type check, test, build

Deployment is intentionally not bundled as a workflow — bring your own. The [Deployment guide](docs/deployment.md) documents one reference approach (Docker → GHCR → a single-host server), which you can adapt to any container host.

## Documentation

See the [docs/](docs/) folder:

**Setup & Architecture**
- [Getting Started](docs/getting-started.md) — setup instructions
- [Architecture](docs/architecture.md) — tech stack, auth flow, RBAC
- [Deployment](docs/deployment.md) — Docker, CI/CD, secrets
- [Security](docs/security.md) — hardening details

**Features**
- [Members](docs/members.md) · [Teams](docs/teams.md) · [Repos](docs/repos.md) · [Invitations](docs/invitations.md)
- [Collaborators](docs/collaborators.md) · [Approvals](docs/approvals.md) · [Audit Log](docs/audit-log.md)
- [Security & Compliance](docs/security-compliance.md) — 2FA, stale access, access reviews
- [Bulk Actions](docs/bulk-actions.md) · [Export & Snapshots](docs/export-snapshots.md)
- [Onboarding & Offboarding](docs/onboarding-offboarding.md)
- [Advanced Features](docs/advanced-features.md) — branch protection, backup, shortcuts, PAT monitoring
- [Notifications](docs/notifications.md) · [Settings](docs/settings.md) · [Dark Theme](docs/dark-theme.md)

**Reference**
- [API Reference](docs/api-reference.md) — all endpoints
- [How-To Guide](docs/how-to.md) — practical usage guide

## License

[MIT](LICENSE) © Roman Kalashnyk, Softermii, and GitPanel contributors. Developed at [Softermii](https://softermii.com).
