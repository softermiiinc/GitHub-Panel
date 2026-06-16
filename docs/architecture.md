# Architecture

## Tech Stack

- **Next.js 16** (App Router) with TypeScript
- **Prisma** ORM with **SQLite** database
- **NextAuth v5** with GitHub OAuth provider (JWT strategy)
- **Octokit** (`@octokit/rest`) for all GitHub API interactions
- **Tailwind CSS** with **shadcn/ui** component library
- **Docker** multi-stage build, runs as non-root user
- **(optional) edge auth gate** (e.g. Cloudflare Zero Trust Access) for defense in depth

## Project Structure

```
GitHub-Panel/
├── .github/workflows/
│   └── ci.yml                    # PR checks: lint, typecheck, build
├── prisma/
│   └── schema.prisma             # Database models (PanelUser, AuditLog, PendingApproval, PanelSettings)
├── src/
│   ├── app/
│   │   ├── layout.tsx            # Root layout (Providers, theme init script)
│   │   ├── login/page.tsx        # Login page
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx        # Dashboard layout (Sidebar + main content)
│   │   │   ├── page.tsx          # Dashboard home (stats cards + recent audit)
│   │   │   ├── members/
│   │   │   │   ├── page.tsx      # Member list
│   │   │   │   ├── invite/page.tsx  # Invite form (single + bulk)
│   │   │   │   └── [username]/page.tsx  # Member detail (teams + repo access)
│   │   │   ├── teams/
│   │   │   │   ├── page.tsx      # Team list (card view + create form)
│   │   │   │   └── [slug]/page.tsx  # Team detail (members + repos tabs)
│   │   │   ├── repos/
│   │   │   │   ├── page.tsx      # Repo list (searchable table)
│   │   │   │   └── [name]/page.tsx  # Repo detail (visibility, archive, collaborators, teams)
│   │   │   ├── invitations/page.tsx  # Pending invitations
│   │   │   ├── approvals/page.tsx    # Approval queue
│   │   │   ├── audit/page.tsx        # Full audit log
│   │   │   └── settings/page.tsx     # Approval config + panel user management
│   │   └── api/
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── me/route.ts                  # GET current user info + role
│   │       ├── dashboard/route.ts           # GET aggregated dashboard data
│   │       ├── panel-users/route.ts         # GET list, PUT update role (owner only)
│   │       ├── members/route.ts             # GET list, POST invite
│   │       ├── members/[username]/route.ts  # DELETE remove
│   │       ├── members/[username]/teams/route.ts  # GET user teams
│   │       ├── members/[username]/repos/route.ts  # GET user repo access
│   │       ├── teams/route.ts               # GET list, POST create
│   │       ├── teams/[slug]/route.ts        # PATCH update, DELETE delete
│   │       ├── teams/[slug]/members/route.ts      # GET list, PUT add
│   │       ├── teams/[slug]/members/[username]/route.ts  # DELETE remove
│   │       ├── teams/[slug]/repos/route.ts        # GET list, PUT add
│   │       ├── teams/[slug]/repos/[name]/route.ts  # DELETE remove
│   │       ├── repos/route.ts               # GET list
│   │       ├── repos/[name]/route.ts        # PATCH update (visibility, archive)
│   │       ├── repos/[name]/collaborators/route.ts      # GET list, PUT add
│   │       ├── repos/[name]/collaborators/[username]/route.ts  # DELETE remove
│   │       ├── repos/[name]/teams/route.ts  # GET list
│   │       ├── invitations/route.ts         # GET list, DELETE cancel
│   │       ├── approvals/route.ts           # GET list
│   │       ├── approvals/[id]/approve/route.ts  # POST approve
│   │       ├── approvals/[id]/reject/route.ts   # POST reject
│   │       ├── settings/route.ts            # GET all, PUT update (owner only)
│   │       ├── audit/route.ts               # GET with filters
│   │       └── org/route.ts                 # GET org info
│   ├── components/
│   │   ├── Sidebar.tsx            # Navigation sidebar with role badge, mobile menu
│   │   ├── RoleContext.tsx        # React context provider for current user role
│   │   ├── ThemeToggle.tsx        # Dark/light mode toggle
│   │   ├── Providers.tsx          # SessionProvider + RoleProvider wrapper
│   │   ├── AuditLogTable.tsx      # Reusable audit log with filters
│   │   ├── MemberTable.tsx        # Member list table
│   │   ├── RepoTable.tsx          # Repo list table
│   │   ├── TeamCard.tsx           # Team card component
│   │   ├── InviteForm.tsx         # Bulk invite form
│   │   ├── ConfirmDialog.tsx      # Confirmation dialog wrapper
│   │   └── ui/                    # shadcn/ui primitives
│   ├── lib/
│   │   ├── auth.ts                # NextAuth config (GitHub OAuth, JWT, allowed users, org role cache)
│   │   ├── roles.ts               # RBAC: role hierarchy, GitHub org role cache, getUserRole, meetsMinRole
│   │   ├── session.ts             # Session helper (getAuthenticatedSession + rate limit + active check)
│   │   ├── rate-limit.ts          # In-memory sliding window rate limiter (60/min/user)
│   │   ├── api-error.ts           # Error sanitization (apiError)
│   │   ├── github.ts              # All GitHub API functions via Octokit
│   │   ├── safety.ts              # Safety constraints (owner protection via GitHub API, permission limits)
│   │   ├── audit.ts               # Audit log read/write + logSensitiveRead
│   │   ├── approvals.ts           # Approval workflow (create, execute, reject, dispatch)
│   │   ├── settings.ts            # Panel settings CRUD
│   │   ├── notify.ts              # Discord webhook notifications
│   │   ├── db.ts                  # Prisma client singleton
│   │   └── utils.ts               # Utility functions (cn)
│   ├── middleware.ts              # Security headers (incl. tightened CSP) + auth redirect
│   └── types/                     # TypeScript type extensions
├── Dockerfile                     # Multi-stage build
├── docker-compose.yml             # Local development
├── docker-compose.prod.yml        # Production compose (bring your own image)
├── entrypoint.sh                  # Env validation + prisma migrate + start
└── .env.local.example             # Environment variable template
```

## Request Flow

```
Browser
  │
  ▼
(optional) Edge auth gate — e.g. Cloudflare Zero Trust Access
  │  authenticates at the edge before requests reach the app
  ▼
Next.js Middleware
  ├── Sets security headers (CSP with frame-ancestors, base-uri, form-action; X-Frame-Options, etc.)
  └── Checks JWT token → redirects to /login if missing
  │
  ▼
API Route Handler
  ├── getAuthenticatedSession()
  │   ├── Verifies JWT session
  │   ├── Checks PanelUser.active (session revocation)
  │   ├── Rate limit check (60 req/min/user)
  │   └── Resolves user role (owner/admin/viewer)
  ├── assertMinRole() — enforces RBAC (e.g., admin+ for writes, owner for settings)
  ├── Safety checks (assertNotRemovingOwner via GitHub API, assertRepoPermissionAllowed, etc.)
  ├── Approval check (isApprovalRequired) → queue or execute
  ├── GitHub API call via Octokit (using GITHUB_PAT)
  ├── Audit log entry (logAction / logSensitiveRead)
  └── Discord notification (notifyOwner)
  │
  ▼
Response → Browser (errors sanitized via apiError)
```

## RBAC (Role-Based Access Control)

The panel implements a three-tier role hierarchy:

| Role | Level | How Assigned |
|------|-------|-------------|
| **viewer** | 0 | Manually set by an owner via Panel Users page |
| **admin** | 1 | Default for all non-owner org members |
| **owner** | 2 | Auto-detected: GitHub org admins are always owners |

### Role Resolution (`src/lib/roles.ts`)

1. Query the GitHub API for the user's org membership role (cached for 1 minute).
2. If the GitHub role is `"admin"` (org owner), return `"owner"`.
3. Otherwise, check the `PanelUser.role` field in the database.
4. If `PanelUser.role` is `"viewer"`, return `"viewer"`.
5. Otherwise return `"admin"` (the default).

### Role Enforcement

- **`getAuthenticatedSession()`** in `src/lib/session.ts` resolves the role on every API request.
- **`assertMinRole(userRole, minRole)`** returns a 403 response if the user's role level is below the minimum.
- The client-side **`RoleContext`** (`src/components/RoleContext.tsx`) fetches the role via `GET /api/me` and provides `isOwner`, `isAdmin`, `isViewer` booleans to components for conditional UI rendering.

### Role Requirements by Operation

| Operation | Minimum Role |
|-----------|-------------|
| Read data (list members, teams, repos, audit) | Any authenticated user |
| Write operations (invite, remove, create, update, delete) | `admin` |
| Making a repo public | `owner` (direct) or `admin` (via approval flow) |
| Modify panel settings | `owner` |
| Manage panel user roles | `owner` |
| Approve / reject pending approvals | `admin` |

## Authentication Flow

The app's own gate is always enforced; an edge gate can be layered in front for defense in depth:

1. **(optional) Edge auth gate**: An identity-aware proxy (e.g. Cloudflare Zero Trust Access, an OAuth2 proxy, or a load balancer's built-in auth) can require authentication at the edge before any request reaches the application. Configured outside the app.

2. **NextAuth GitHub OAuth** (application layer): The Next.js app has its own GitHub OAuth flow. On sign-in, the app checks if the user's GitHub username is in the `ALLOWED_GITHUB_USERS` comma-separated list. Only matching usernames are allowed in.

Session details:
- Strategy: JWT (no database sessions)
- Max age: 8 hours
- Custom claims: `githubUsername` and `panelUserId` are added to the JWT token and session
- On first login, a `PanelUser` record is upserted in SQLite
- On login, the user's GitHub org role is pre-cached for RBAC (1-minute TTL)

## Rate Limiting

An in-memory sliding window rate limiter (`src/lib/rate-limit.ts`) enforces 60 requests per minute per user. The limiter is checked inside `getAuthenticatedSession()` on every API call. When exceeded, a `429 Too Many Requests` response is returned. Old entries are cleaned up every 5 minutes.

## Database Schema

The app uses SQLite via Prisma with four models:

**PanelUser** -- Users who can log into the panel.
- `id` (cuid, PK)
- `githubUsername` (unique)
- `email`, `name` (optional, from GitHub profile)
- `role` (default: `"admin"`, can be `"admin"` or `"viewer"`)
- `active` (boolean, default: `true` -- set to `false` to revoke access)
- `lastLoginAt` (updated on each login)
- Relations: `auditLogs[]`, `approvalRequests[]`

**AuditLog** -- Every action performed through the panel.
- `id` (cuid, PK)
- `action` (string, e.g. `"invite_member"`, `"delete_team"`, `"view_member_access"`)
- `target` (string, e.g. username, team slug, repo name)
- `details` (JSON string, optional extra context)
- `status` (`"success"`, `"failed"`, or `"pending_approval"`)
- `panelUserId` (FK to PanelUser)
- `createdAt`

**PendingApproval** -- Actions waiting for approval before execution.
- `id` (cuid, PK)
- `action`, `target`, `details` (same as AuditLog)
- `requestedBy` (FK to PanelUser)
- `status` (default: `"pending"`, then `"approved"`, `"rejected"`, or `"failed"`)
- `reviewedBy` (string, optional)
- `reviewedAt` (datetime, optional)
- `createdAt`

**PanelSettings** -- Key-value configuration store.
- `id` (cuid, PK)
- `key` (unique string, e.g. `"approval_required_actions"`)
- `value` (string, often JSON-encoded)

## Key Design Decisions

- **Single PAT**: All GitHub API calls use a single org-owner PAT (`GITHUB_PAT`). Panel users authenticate via OAuth but their identity is only used for audit logging and RBAC, not for GitHub API calls. This means every panel user effectively has the same permissions as the PAT holder (subject to their panel role).

- **Server-only GitHub client**: The `getOctokit()` function throws if called in the browser (`typeof window !== "undefined"`). The PAT never leaves the server.

- **Safety module**: Hard-coded constraints prevent dangerous operations regardless of who is logged in: no promoting to org owner, no removing the org owner (checked via GitHub API, not env vars), no granting repo admin access.

- **Owner detection via GitHub API**: Organization owners are detected by querying the GitHub membership API (not by an environment variable). This means owner status cannot be spoofed by misconfiguring an env var. The result is cached for 1 minute.

- **Error sanitization**: The `apiError()` function in `src/lib/api-error.ts` ensures internal error details are never leaked to the client. Only `SafetyError` messages (which are written by the application) and known safe patterns are forwarded. Unknown errors return a generic message.

- **Session revocation**: Each API request checks `PanelUser.active` in the database. Setting `active = false` immediately blocks a user from all API access, even if their JWT is still valid.

- **Approval workflow**: Configurable per-action. When an action requires approval, it is stored in `PendingApproval` instead of executing. A different user (admin+) can then approve (which triggers execution) or reject. Self-approval is blocked.

- **Audit everything**: Every action (success, failure, or pending approval) is logged to the `AuditLog` table with the acting user, target, and status. Sensitive reads (viewing member access maps, viewing panel users list) are also logged.

- **PAT redaction**: If a GitHub API call fails and the error message contains a PAT (`ghp_...`), it is replaced with `ghp_***REDACTED***` before logging or returning to the client.

## UI Design

The interface follows a polished, modern design language:

- **Typography**: Inter font loaded via `next/font/google` (self-hosted by Next.js, not a `<link>` tag). Applied through the CSS variable `--font-inter` set on `<html>`. All text is rendered with `antialiased` smoothing on `<body>`.
- **Sidebar**: Glass morphism effect using `backdrop-blur-xl` with semi-transparent backgrounds (`bg-white/80 dark:bg-[#0f0f0f]/80`) and softer borders at 40% opacity.
- **Cards and containers**: `rounded-xl` border radius with hover shadow lift effects and smooth `cubic-bezier` transitions.
- **Borders**: Softer, using 40-60% opacity (`border-gray-200/60 dark:border-gray-800/60`) throughout the app.
- **Focus states**: Indigo focus rings for interactive elements.
- **Tables**: Unified style across all pages -- `rounded-xl` containers, subtle hover rows, uppercase `tracking-wider` headers.
- **Transitions**: Smooth animations using `cubic-bezier` timing functions.
- **Scrollbar**: Custom styled scrollbar for a cleaner look.
