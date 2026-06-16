# Security

## Overview

The GitHub Panel implements multiple layers of security: role-based access control (RBAC), rate limiting, error sanitization, session revocation, safety constraints, authentication middleware, tightened Content Security Policy, input validation, sensitive read auditing, and secret redaction.

## Role-Based Access Control (RBAC)

The panel enforces a three-tier role hierarchy defined in `src/lib/roles.ts`:

| Role | Level | Capabilities |
|------|-------|-------------|
| **viewer** | 0 | Read-only access to all pages |
| **admin** | 1 | All write operations (invite, remove, create, update, delete, approve) |
| **owner** | 2 | Everything admin can do, plus: manage settings, manage panel user roles, make repos public directly (admins can request via approval) |

### Role Resolution

Role is resolved on every API request inside `getAuthenticatedSession()`:

1. The GitHub API is queried for the user's org membership role (result cached for 1 minute via `orgRoleCache`).
2. If the GitHub org role is `"admin"`, the user is an organization owner and gets the `owner` panel role.
3. Otherwise, the `PanelUser.role` column in the database is checked. If set to `"viewer"`, that role is used.
4. The default for all other users is `"admin"`.

GitHub org admins are always owners -- their role cannot be changed via the Panel Users page.

### Org Role Cache

The GitHub org role is cached in memory with a 1-minute TTL (`src/lib/roles.ts`). This avoids hitting the GitHub API on every request while keeping the cache fresh enough to reflect role changes promptly. The cache is pre-warmed on login (`src/lib/auth.ts` calls `cacheOrgRole()`).

### Role Enforcement

- **Server-side**: `assertMinRole(userRole, minRole)` in `src/lib/session.ts` returns a `403` response with `"Requires {minRole} role or higher"` if the check fails.
- **Client-side**: The `RoleContext` (`src/components/RoleContext.tsx`) provides `isOwner`, `isAdmin`, `isViewer` booleans for conditional UI rendering (hiding buttons, disabling forms). This is a UX convenience only; the server always enforces roles independently.

## Rate Limiting

An in-memory sliding window rate limiter (`src/lib/rate-limit.ts`) is checked on every API request:

- **Window**: 1 minute
- **Limit**: 60 requests per user
- **Response when exceeded**: `429 Too Many Requests` with `{ "error": "Too many requests. Please wait a moment." }`
- **Cleanup**: Old entries are pruned every 5 minutes

The rate limiter is keyed by `session.user.id` (the PanelUser cuid), not by IP address.

## Error Sanitization

The `apiError()` function in `src/lib/api-error.ts` ensures internal error details are never leaked to the client:

- **`SafetyError`** messages are forwarded as-is (status 400) -- these are safe because the application wrote them.
- **Known patterns**: `"already exists"` returns 409, `"not found"` returns 404, `"Cannot"` returns 400.
- **Everything else**: The full error is logged server-side via `console.error`, but the client receives a generic fallback message (default: `"An error occurred"`, status 500).

This prevents internal stack traces, database errors, or GitHub API details from reaching the browser.

## Session Revocation

Each API request checks the `PanelUser.active` field in the database:

```
getAuthenticatedSession()
  ├── Verify JWT
  ├── Check PanelUser.active → if false: 403 "Account deactivated"
  ├── Rate limit check
  └── Resolve role
```

Setting `active = false` on a PanelUser record immediately blocks all API access, even if the user's JWT has not expired. This provides an instant kill-switch without needing to invalidate JWTs.

## Safety Constraints

The safety module (`src/lib/safety.ts`) enforces hard-coded constraints that cannot be bypassed:

### No Owner Promotion

```typescript
assertNotPromotingToOwner(role)
```

Throws `SafetyError` if `role === "admin"`. Members can only be invited with the `"member"` role.

### No Owner Removal (via GitHub API)

```typescript
assertNotRemovingOwner(username)
```

Queries the GitHub API (via `isGitHubOrgAdmin()`) to check if the target user is an org admin. If so, throws `SafetyError: "Cannot remove a GitHub organization owner."` This check uses the live GitHub API, not an environment variable, so it cannot be spoofed.

### Repo Permission Validation

```typescript
assertRepoPermissionAllowed(permission)
```

Validates that the permission is one of: `pull`, `push`, `maintain`, `triage`. Any other value (including `admin`) is rejected with a `SafetyError`. Used when adding team repos and adding collaborators.

## Security Headers

The middleware (`src/middleware.ts`) sets the following headers on every response:

| Header | Value |
|--------|-------|
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` |
| `X-XSS-Protection` | `1; mode=block` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |

### Content Security Policy

**Development** (`NODE_ENV === "development"`):

```
default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' https://avatars.githubusercontent.com data:; connect-src 'self' ws://localhost:*
```

**Production**:

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' https://avatars.githubusercontent.com data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

Key differences in production:
- No `unsafe-eval` (blocks eval-based attacks)
- No `ws://localhost:*` (only needed for HMR in dev)
- **`frame-ancestors 'none'`** -- prevents the app from being embedded in iframes (clickjacking protection, complements `X-Frame-Options: DENY`)
- **`base-uri 'self'`** -- prevents `<base>` tag injection attacks
- **`form-action 'self'`** -- prevents forms from submitting to external domains

Images from `avatars.githubusercontent.com` are allowed for GitHub user avatars.

## Sensitive Read Auditing

The `logSensitiveRead()` function in `src/lib/audit.ts` logs access to sensitive data without blocking the response (fire-and-forget):

| Action | Trigger |
|--------|---------|
| `view_member_access` | Viewing a member's repo access map (`GET /api/members/[username]/repos`) |
| `view_panel_users` | Viewing the panel users list (`GET /api/panel-users`) |

These entries appear in the audit log with status `"success"` and allow administrators to track who viewed sensitive information.

## Origin Validation

In production, the middleware rejects non-GET/HEAD requests where the `Origin` header doesn't match the `Host` header. This provides defense-in-depth against CSRF attacks beyond what SameSite cookies offer.

- Only enforced in production (`NODE_ENV !== "development"`)
- Returns 403 "Cross-origin request rejected" on mismatch
- Safe for same-origin requests (no Origin header = allowed, matching Origin = allowed)

## IP Rate Limiting on Unauthenticated Routes

Authentication routes (`/login`, `/api/auth/*`) are rate limited by IP address:

- **20 requests per minute** per IP (sliding window)
- Prevents brute-force OAuth attempts and login page abuse
- Returns 429 "Too many requests" when exceeded
- IP extracted from `x-forwarded-for` header (Cloudflare/proxy compatible)

This is separate from the per-user rate limiter (60 req/min) which applies to authenticated API routes.

## Login Denial Logging

Failed login attempts (username not in `ALLOWED_GITHUB_USERS`) are logged to the server console with the attempted username. This provides visibility into unauthorized access attempts without storing sensitive data.

## Auth Middleware

The middleware runs on all routes except `_next/static`, `_next/image`, and `favicon.ico` (configured via the `matcher`).

For any request not targeting `/login` or `/api/auth`, the middleware checks for a valid JWT token using `getToken()` from `next-auth/jwt`. If no token is found, the user is redirected to `/login`.

## PAT Redaction

The `safeGitHubCall` wrapper in `src/lib/github.ts` catches all errors from GitHub API calls and sanitizes them:

```typescript
const sanitized = message.replace(/ghp_[a-zA-Z0-9]+/g, "ghp_***REDACTED***");
```

This ensures that if a PAT accidentally appears in an error message, it is never exposed in logs or API responses.

## PAT Health Monitoring

The app monitors the health of the configured GitHub PAT:

- **Dashboard banner**: Owners see a warning banner when the PAT is expiring (14 days = warning, 7 days = critical, 0 = expired)
- **Daily cron (8AM)**: Checks PAT health and sends Discord notification if warning/critical/expired
- **API endpoint**: `GET /api/security/pat` (owner only) returns PAT validity, expiry, and scopes

**How expiry is detected:**

1. **GitHub header** (preferred): The `github-authentication-token-expiration` response header provides the exact expiry date for tokens created with an expiry on GitHub
2. **Env var fallback**: If the PAT has no GitHub expiry, set `PAT_CREATED_AT` (ISO date) and optionally `PAT_MAX_AGE_DAYS` (default 90) for age-based rotation reminders

## JSON Body Parsing

All API routes use `safeJson()` from `src/lib/api-error.ts` to parse request bodies. If the body is malformed JSON, the route returns 400 "Invalid JSON body" instead of crashing with an unhandled error.

## Input Validation

### GitHub Username Regex

The `POST /api/members` endpoint validates usernames against the official GitHub username format:

```
^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$
```

This ensures:
- Starts with an alphanumeric character
- Contains only alphanumeric characters and hyphens
- Hyphens cannot be consecutive or trailing
- Maximum length of 39 characters

### Other Validations

- Team name: required, max 100 characters
- Team/repo description: optional, max 500 characters
- Repo name: required, max 100 characters
- Access review notes: optional, max 500 characters
- Invitation ID: must be a positive number
- Privacy: must be `"closed"` or `"secret"` (defaults to `"closed"`)
- Roles: must be `"member"` or `"maintainer"` (defaults to `"member"`)
- Panel user role: must be `"admin"` or `"viewer"`
- Stale access thresholds: clamped to 1–3650 days
- Pagination: limit/offset validated as positive integers
- Bulk operations: capped at 100 items per request
- CSV export: formula injection protection (prefixes `=`, `+`, `-`, `@` with `'`)

## Session Management

- **Strategy**: JWT (no server-side session store)
- **Max age**: 8 hours (`8 * 60 * 60` seconds)
- **Custom claims**: `githubUsername` and `panelUserId` are embedded in the JWT
- **Sign-in page**: `/login`
- **Error page**: `/login`
- **Allowed users**: Controlled by `ALLOWED_GITHUB_USERS` (comma-separated list, case-insensitive comparison)
- **PanelUser upsert**: On every sign-in, the user's `PanelUser` record is created or updated with their email, name, and `lastLoginAt`
- **Org role pre-cache**: On sign-in, the user's GitHub org role is fetched and cached for RBAC

## Optional: edge auth gate

For defense in depth you can place an identity-aware proxy in front of the app — e.g. Cloudflare Zero Trust Access, an OAuth2 proxy, or a load balancer's built-in auth — so users authenticate at the edge before any request reaches the application. This is configured outside the app. It is optional: the app always enforces its own GitHub OAuth and the `ALLOWED_GITHUB_USERS` allowlist.
