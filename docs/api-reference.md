# API Reference

All API endpoints require authentication (a valid NextAuth JWT session) unless otherwise noted. Unauthenticated requests receive a `401 Unauthorized` response with `{ "error": "Unauthorized" }`.

All endpoints return JSON. Error responses follow the format `{ "error": "message" }` with an appropriate HTTP status code.

When an action is configured to require approval, the response is `{ "pending": true, "approvalId": "cuid" }` instead of the normal success response.

## Common Error Responses

| Status | Meaning |
|--------|---------|
| `401` | Unauthenticated (no valid session) |
| `403` | Forbidden -- role insufficient (`"Requires {role} role or higher"`) or account deactivated (`"Account deactivated"`) |
| `429` | Rate limit exceeded (`"Too many requests. Please wait a moment."`) -- 60 requests/min/user |

Error sanitization (`src/lib/api-error.ts`): Internal errors return a generic message. Only `SafetyError` messages and known-safe patterns are forwarded to the client.

---

## Auth

### `GET /api/auth/[...nextauth]`

NextAuth.js handler. Handles OAuth callbacks, session checks, and CSRF tokens.

- **Auth**: Managed by NextAuth

### `POST /api/auth/[...nextauth]`

NextAuth.js handler. Handles sign-in, sign-out, and callback processing.

- **Auth**: Managed by NextAuth

---

## Me

### `GET /api/me`

Get current user info including resolved role.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  {
    "id": "cuid...",
    "githubUsername": "octocat",
    "name": "Octo Cat",
    "role": "admin"
  }
  ```
  `role` is one of `"owner"`, `"admin"`, or `"viewer"`.

---

## Dashboard

### `GET /api/dashboard`

Get aggregated dashboard data.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  {
    "rateLimit": { "limit": 5000, "remaining": 4950, "reset": "2025-01-01T01:00:00.000Z" },
    "org": { "name": "My Org", "plan": "team", "seats": 10, "totalSeats": 25, "twoFactorRequired": true },
    "recentLogins": [{ "githubUsername": "octocat", "lastLoginAt": "2025-01-01T00:00:00.000Z" }],
    "actionsToday": 15,
    "topUsersThisWeek": [{ "username": "octocat", "actions": 42 }],
    "currentUser": { "role": "admin", "username": "octocat" }
  }
  ```

### `GET /api/dashboard/activity`

Get activity chart data (daily action counts and action type breakdown for the last 14 days).

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  {
    "dailyActivity": [{ "date": "2025-01-01", "count": 12 }],
    "actionBreakdown": [{ "action": "invite_member", "count": 5 }]
  }
  ```

---

## Org

### `GET /api/org`

Get organization information.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  {
    "name": "My Org",
    "login": "my-org",
    "description": "Organization description",
    "plan": { "name": "team", "space": 976562499, "private_repos": 999999 },
    "public_repos": 10,
    "total_private_repos": 25,
    "owned_private_repos": 25,
    "collaborators": 5,
    "two_factor_requirement_enabled": true
  }
  ```

---

## Panel Users

### `GET /api/panel-users`

List all panel users with their effective roles.

- **Auth**: Required (any role)
- **Audit**: Logged as `view_panel_users` (sensitive read)
- **Response**: `200 OK`
  ```json
  [
    {
      "id": "cuid...",
      "githubUsername": "octocat",
      "name": "Octo Cat",
      "email": "octo@example.com",
      "role": "admin",
      "active": true,
      "lastLoginAt": "2025-01-01T00:00:00.000Z",
      "effectiveRole": "owner",
      "isGitHubOrgAdmin": true
    }
  ]
  ```

### `PUT /api/panel-users`

Update a user's role.

- **Auth**: Required
- **Role**: `owner`
- **Request body**:
  ```json
  { "userId": "cuid...", "role": "viewer" }
  ```
  `role` must be `"admin"` or `"viewer"`.
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `400` -- "userId and role (admin/viewer) required"
  - `403` -- "Requires owner role or higher" or "Cannot change role of GitHub org admins -- they are always owners"
  - `404` -- "User not found"

### `PATCH /api/panel-users`

Toggle a user's active status (activate/deactivate).

- **Auth**: Required
- **Role**: `owner`
- **Request body**:
  ```json
  { "userId": "cuid...", "active": false }
  ```
  `active` must be a boolean.
- **Audit**: Logged as `reactivate_user` or `deactivate_user`
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `400` -- "userId and active (boolean) required" or "Cannot deactivate your own account"
  - `403` -- "Requires owner role or higher"

---

## Members

### `GET /api/members`

List all organization members with their roles.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  [
    {
      "login": "octocat",
      "avatar_url": "https://avatars.githubusercontent.com/u/...",
      "role_name": "member"
    }
  ]
  ```
  `role_name` is `"admin"` (org owner) or `"member"`.

### `POST /api/members`

Invite a new member to the organization.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**:
  ```json
  { "username": "octocat" }
  ```
- **Validation**: Username must match `^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$`. Seat availability is checked before inviting.
- **Safety**: `assertNotPromotingToOwner("member")` (always passes)
- **Approval**: Checked for `invite_member`
- **Response**: `200 OK` -- GitHub membership data or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `400` -- "Username required", "Invalid GitHub username format", or seat unavailable message
  - `403` -- "Requires admin role or higher"
  - `500` -- GitHub API error (sanitized)

### `DELETE /api/members/[username]`

Remove a member from the organization.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `username` -- GitHub username to remove
- **Safety**: `assertNotRemovingOwner(username)` -- queries GitHub API; blocks removal of org admins
- **Approval**: Checked for `remove_member`
- **Response**: `200 OK` -- `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `403` -- "Requires admin role or higher"
  - `400` -- "Cannot remove a GitHub organization owner."
  - `500` -- GitHub API error

### `GET /api/members/[username]/teams`

List all teams a user belongs to.

- **Auth**: Required (any role)
- **URL params**: `username` -- GitHub username
- **Response**: `200 OK`
  ```json
  [
    {
      "slug": "engineering",
      "name": "Engineering",
      "privacy": "closed"
    }
  ]
  ```

### `GET /api/members/[username]/repos`

List all repos a user has access to with access source (team vs direct).

- **Auth**: Required (any role)
- **URL params**: `username` -- GitHub username
- **Audit**: Logged as `view_member_access` (sensitive read)
- **Response**: `200 OK` -- Array of repo access objects with repository name, permission, and access source (team inheritance or direct)

### `GET /api/members/[username]/activity`

Get a user's recent GitHub activity (events).

- **Auth**: Required (any role)
- **URL params**: `username` -- GitHub username
- **Audit**: Logged as `view_user_activity` (sensitive read)
- **Response**: `200 OK` -- Array of GitHub activity events

---

## Teams

### `GET /api/teams`

List all organization teams.

- **Auth**: Required (any role)
- **Response**: `200 OK` -- Array of GitHub team objects with `slug`, `name`, `description`, `privacy`, `members_count`, `repos_count`

### `POST /api/teams`

Create a new team.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**:
  ```json
  {
    "name": "my-team",
    "description": "Optional description",
    "privacy": "closed"
  }
  ```
  `privacy` must be `"closed"` or `"secret"` (defaults to `"closed"`).
- **Approval**: Checked for `create_team`
- **Response**: `200 OK` -- GitHub team data or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `400` -- "Team name required"
  - `403` -- "Requires admin role or higher"
  - `500` -- GitHub API error

### `PATCH /api/teams/[slug]`

Update team name, description, or privacy.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `slug` -- team slug
- **Request body** (all fields optional):
  ```json
  {
    "name": "new-name",
    "description": "New description",
    "privacy": "secret"
  }
  ```
- **Audit**: Logged as `update_team`
- **Response**: `200 OK` -- Updated GitHub team data
- **Errors**:
  - `403` -- "Requires admin role or higher"

### `DELETE /api/teams/[slug]`

Delete a team.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `slug` -- team slug
- **Approval**: Checked for `delete_team`
- **Response**: `200 OK` -- `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `403` -- "Requires admin role or higher"

### `GET /api/teams/[slug]/members`

List members of a team.

- **Auth**: Required (any role)
- **URL params**: `slug` -- team slug
- **Response**: `200 OK` -- Array of member objects with `login`, `avatar_url`

### `PUT /api/teams/[slug]/members`

Add a member to a team.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `slug` -- team slug
- **Request body**:
  ```json
  { "username": "octocat", "role": "member" }
  ```
  `role` must be `"member"` or `"maintainer"` (defaults to `"member"`).
- **Approval**: Checked for `add_to_team`
- **Response**: `200 OK` -- GitHub membership data or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `400` -- "Username required"
  - `403` -- "Requires admin role or higher"

### `DELETE /api/teams/[slug]/members/[username]`

Remove a member from a team.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `slug` -- team slug, `username` -- GitHub username
- **Approval**: Checked for `remove_from_team`
- **Response**: `200 OK` -- `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `403` -- "Requires admin role or higher"

### `GET /api/teams/[slug]/repos`

List repos the team has access to.

- **Auth**: Required (any role)
- **URL params**: `slug` -- team slug
- **Response**: `200 OK` -- Array of repo objects with `name`, `visibility`, `permissions`

### `PUT /api/teams/[slug]/repos`

Add a repo to a team with a permission level.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `slug` -- team slug
- **Request body**:
  ```json
  { "repo": "my-repo", "permission": "push" }
  ```
  `permission` must be `"pull"`, `"triage"`, `"push"`, or `"maintain"`. `"admin"` is blocked.
- **Approval**: Checked for `set_repo_access`
- **Response**: `200 OK` -- `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `400` -- "Repo name required" or "Permission must be one of: pull, push, maintain, triage"
  - `403` -- "Requires admin role or higher"

### `DELETE /api/teams/[slug]/repos/[name]`

Remove a repo from a team.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `slug` -- team slug, `name` -- repo name
- **Approval**: Checked for `set_repo_access`
- **Response**: `200 OK` -- `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `403` -- "Requires admin role or higher"

### `POST /api/teams/[slug]/sync-repos`

Bulk-add a team to ALL organization repositories with a given permission. This is a powerful action restricted to owners.

- **Auth**: Required
- **Role**: `owner`
- **URL params**: `slug` -- team slug
- **Request body**:
  ```json
  { "permission": "push" }
  ```
  `permission` must be `"pull"`, `"push"`, `"triage"`, `"maintain"`, or `"admin"` (defaults to `"admin"`).
- **Audit**: Logged as `sync_team_repos`
- **Response**: `200 OK`
  ```json
  { "success": 42, "failed": 0, "total": 42 }
  ```
- **Errors**:
  - `400` -- "Invalid permission"
  - `403` -- "Requires owner role or higher"

---

## Repos

### `GET /api/repos`

List all organization repositories.

- **Auth**: Required (any role)
- **Response**: `200 OK` -- Array of GitHub repo objects sorted by `updated` (most recent first)

### `POST /api/repos`

Create a new organization repository.

- **Auth**: Required
- **Role**: `admin` or higher (`owner` required for public repos)
- **Request body**:
  ```json
  {
    "name": "my-repo",
    "description": "Optional description",
    "visibility": "private",
    "auto_init": true,
    "gitignore_template": "Node",
    "license_template": "mit"
  }
  ```
  `name` is required (max 100 chars). `visibility` must be `"public"`, `"private"`, or `"internal"`. `description` max 500 chars.
- **Audit**: Logged as `create_repo`
- **Response**: `200 OK` -- `{ "success": true, "repo": {...} }`
- **Errors**:
  - `400` -- "Repository name required (max 100 chars)", "Description must be under 500 characters", or "Visibility must be public, private, or internal"
  - `403` -- "Only owners can create public repositories" or "Requires admin role or higher"

### `GET /api/repos/templates`

List all template repositories in the organization.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  [
    { "name": "template-repo", "description": "A template", "visibility": "private" }
  ]
  ```

### `PATCH /api/repos/[name]`

Update repository visibility, archive status, description, or homepage.

- **Auth**: Required
- **Role**: `admin` or higher for making private/archiving/description/homepage; `owner` for making public directly, or `admin` with approval flow
- **URL params**: `name` -- repo name
- **Request body** (all fields optional):
  ```json
  {
    "visibility": "private",
    "archived": true,
    "description": "New description",
    "homepage": "https://example.com"
  }
  ```
  `visibility` can be `"public"` or `"private"`. `archived` can be `true` or `false`.
- **Role details**:
  - Making a repo **public**: `owner` can do it directly. Non-owner `admin` users are routed through the approval flow if `update_repo` is configured as an approval-required action; otherwise they receive a 403.
  - Making a repo **private** requires `admin` role.
  - Archiving/unarchiving requires `admin` role.
  - Description/homepage changes require `admin` role.
- **Approval**: Checked for `update_repo` (non-owner admins making a repo public)
- **Audit**: `update_repo` for visibility/description/homepage changes, `archive_repo` or `unarchive_repo` for archive changes
- **Response**: `200 OK` -- `{ "success": true }` or `{ "pending": true, "approvalId": "..." }` (when routed through approval)
- **Errors**:
  - `403` -- "Only owners can make repositories public. Enable approval for this action in settings." (non-owner admin without approval configured) or "Requires admin role or higher"

### `GET /api/repos/[name]/collaborators`

List collaborators for a repository.

- **Auth**: Required (any role)
- **URL params**: `name` -- repo name
- **Response**: `200 OK` -- Array of collaborator objects with `login`, `avatar_url`, `role_name`, `permissions`

### `PUT /api/repos/[name]/collaborators`

Add an outside collaborator to a repository.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `name` -- repo name
- **Request body**:
  ```json
  { "username": "octocat", "permission": "push" }
  ```
  `permission` must be `"pull"`, `"triage"`, `"push"`, or `"maintain"`. `"admin"` is blocked.
- **Approval**: Checked for `set_repo_access`
- **Response**: `200 OK` -- `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `400` -- "Username required" or "Permission must be one of: pull, push, maintain, triage"
  - `403` -- "Requires admin role or higher"

### `DELETE /api/repos/[name]/collaborators/[username]`

Remove a collaborator from a repository.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `name` -- repo name, `username` -- GitHub username
- **Approval**: Checked for `set_repo_access`
- **Response**: `200 OK` -- `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `403` -- "Requires admin role or higher"

### `GET /api/repos/[name]/teams`

List teams with access to a repository.

- **Auth**: Required (any role)
- **URL params**: `name` -- repo name
- **Response**: `200 OK` -- Array of team objects with `slug`, `name`, `permission`

### `GET /api/repos/[name]/branches`

List branches for a repository.

- **Auth**: Required (any role)
- **URL params**: `name` -- repo name
- **Response**: `200 OK`
  ```json
  [
    { "name": "main", "protected": true }
  ]
  ```

### `GET /api/repos/[name]/branches/[branch]/protection`

Get branch protection rules for a specific branch.

- **Auth**: Required (any role)
- **URL params**: `name` -- repo name, `branch` -- branch name
- **Response**: `200 OK` -- Protection rules object or `null` if no protection is set
  ```json
  {
    "required_pull_request_reviews": {
      "required_approving_review_count": 1,
      "dismiss_stale_reviews": false
    },
    "required_status_checks": { "strict": true, "contexts": ["ci/build"] },
    "enforce_admins": false,
    "allow_force_pushes": false,
    "allow_deletions": false,
    "required_linear_history": false
  }
  ```

### `PUT /api/repos/[name]/branches/[branch]/protection`

Update branch protection rules.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `name` -- repo name, `branch` -- branch name
- **Request body**:
  ```json
  {
    "required_pull_request_reviews": { "required_approving_review_count": 1, "dismiss_stale_reviews": true },
    "required_status_checks": { "strict": true, "contexts": ["ci/build"] },
    "enforce_admins": true,
    "allow_force_pushes": false,
    "allow_deletions": false,
    "required_linear_history": false
  }
  ```
  All fields are optional and default to `false`/`null`.
- **Audit**: Logged as `update_branch_protection`
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `403` -- "Requires admin role or higher"

### `DELETE /api/repos/[name]/branches/[branch]/protection`

Remove all branch protection rules from a branch.

- **Auth**: Required
- **Role**: `owner`
- **URL params**: `name` -- repo name, `branch` -- branch name
- **Audit**: Logged as `remove_branch_protection`
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `403` -- "Requires owner role or higher"

---

## Invitations

### `GET /api/invitations`

List pending organization invitations.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  [
    {
      "id": 12345,
      "login": "octocat",
      "email": null,
      "role": "direct_member",
      "created_at": "2025-01-01T00:00:00Z",
      "inviter": { "login": "admin-user" }
    }
  ]
  ```

### `DELETE /api/invitations`

Cancel a pending invitation.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**:
  ```json
  { "invitationId": 12345 }
  ```
- **Validation**: `invitationId` must be a positive number
- **Approval**: Checked for `cancel_invitation`
- **Response**: `200 OK` -- `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Errors**:
  - `400` -- "invitationId (positive number) required"
  - `403` -- "Requires admin role or higher"

---

## Outside Collaborators

### `GET /api/collaborators`

List all outside collaborators across the organization.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  [
    {
      "login": "external-user",
      "avatar_url": "https://avatars.githubusercontent.com/u/...",
      "html_url": "https://github.com/external-user"
    }
  ]
  ```

### `DELETE /api/collaborators`

Remove an outside collaborator from the organization.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**:
  ```json
  { "username": "external-user" }
  ```
- **Audit**: Logged as `remove_outside_collaborator`
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `400` -- "Username is required"
  - `403` -- "Requires admin role or higher"

---

## Approvals

### `GET /api/approvals`

List approvals with optional status filter.

- **Auth**: Required (any role)
- **Query params**: `?status=pending` (optional: `pending`, `approved`, `rejected`, `failed`)
- **Response**: `200 OK`
  ```json
  [
    {
      "id": "cuid...",
      "action": "remove_member",
      "target": "octocat",
      "details": null,
      "requestedBy": "cuid...",
      "requester": { "githubUsername": "admin", "name": "Admin User" },
      "status": "pending",
      "reviewedBy": null,
      "reviewedAt": null,
      "createdAt": "2025-01-01T00:00:00.000Z"
    }
  ]
  ```

### `POST /api/approvals/[id]/approve`

Approve and execute a pending action.

- **Auth**: Required
- **Role**: `admin` or higher
- **Self-approval**: Blocked (reviewer must differ from requester)
- **URL params**: `id` -- approval ID (cuid)
- **Response**: `200 OK` -- `{ "success": true }`
- **Side effects**: Executes the stored GitHub action, creates audit log, sends Discord notification
- **Errors**:
  - `403` -- "Requires admin role or higher"
  - `500` -- "Approval not found or already processed", "Cannot approve your own request", or GitHub API error

### `POST /api/approvals/[id]/reject`

Reject a pending action.

- **Auth**: Required
- **Role**: `admin` or higher
- **Self-rejection**: Blocked (reviewer must differ from requester)
- **URL params**: `id` -- approval ID (cuid)
- **Response**: `200 OK` -- `{ "success": true }`
- **Side effects**: Creates audit log, sends Discord notification
- **Errors**:
  - `403` -- "Requires admin role or higher"
  - `500` -- "Approval not found or already processed" or "Cannot reject your own request"

---

## Settings

### `GET /api/settings`

Get all panel settings.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  {
    "approval_required_actions": "[\"remove_member\",\"delete_team\",\"update_repo\"]"
  }
  ```

### `PUT /api/settings`

Update a setting.

- **Auth**: Required
- **Role**: `owner`
- **Request body**:
  ```json
  { "key": "approval_required_actions", "value": ["remove_member", "delete_team", "update_repo"] }
  ```
- **Audit**: Logged as `update_setting`
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `400` -- "Key required"
  - `403` -- "Requires owner role or higher"

---

## Audit

### `GET /api/audit`

List audit log entries with optional filters.

- **Auth**: Required (any role)
- **Query params**:
  - `action` (string, optional) -- exact match
  - `target` (string, optional) -- substring match
  - `from` (ISO date, optional) -- entries on or after
  - `to` (ISO date, optional) -- entries on or before (end-of-day)
  - `limit` (number, optional) -- max 200, default 50
  - `offset` (number, optional) -- default 0
- **Response**: `200 OK`
  ```json
  [
    {
      "id": "cuid...",
      "action": "invite_member",
      "target": "octocat",
      "details": null,
      "status": "success",
      "createdAt": "2025-01-01T00:00:00.000Z",
      "panelUser": { "name": "Admin", "githubUsername": "admin" }
    }
  ]
  ```

---

## Notifications

### `GET /api/notifications`

List notification history (Discord webhook delivery logs).

- **Auth**: Required
- **Role**: `admin` or higher
- **Query params**:
  - `status` (string, optional) -- filter by status (e.g. `"sent"`, `"failed"`)
  - `limit` (number, optional) -- max 500, default 100
  - `offset` (number, optional) -- default 0
- **Response**: `200 OK`
  ```json
  {
    "logs": [
      {
        "id": "cuid...",
        "action": "remove_member",
        "target": "octocat",
        "message": "admin removed octocat from the organization",
        "status": "sent",
        "error": null,
        "createdAt": "2025-01-01T00:00:00.000Z"
      }
    ],
    "total": 42
  }
  ```

### `POST /api/notifications/[id]/retry`

Retry a failed notification delivery.

- **Auth**: Required
- **Role**: `admin` or higher
- **URL params**: `id` -- notification log ID
- **Side effects**: Sends the webhook again and creates a new notification log entry
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `400` -- "Notification was already sent successfully" or "No webhook URL configured"
  - `404` -- "Notification not found"
  - `502` -- Retry failed (webhook delivery error)

---

## Security

### `GET /api/security/2fa`

Get 2FA compliance statistics for the organization.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  {
    "total": 50,
    "compliant": 48,
    "nonCompliant": 2,
    "compliancePercent": 96,
    "nonCompliantMembers": [
      { "login": "octocat", "avatar_url": "https://avatars.githubusercontent.com/u/..." }
    ]
  }
  ```

### `POST /api/security/2fa`

Toggle the organization-wide 2FA requirement.

- **Auth**: Required
- **Role**: `owner`
- **Request body**:
  ```json
  { "enabled": true }
  ```
  `enabled` must be a boolean.
- **Audit**: Logged as `enable_2fa_requirement` or `disable_2fa_requirement`
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `400` -- "enabled (boolean) is required"
  - `403` -- "Requires owner role or higher"

### `GET /api/security/stale`

Detect stale repositories and users without recent panel activity.

- **Auth**: Required (any role)
- **Query params**:
  - `userDays` (number, optional) -- threshold in days for stale users (default 90)
  - `repoDays` (number, optional) -- threshold in days for stale repos (default 180)
- **Response**: `200 OK`
  ```json
  {
    "staleUsers": [
      {
        "login": "octocat",
        "avatar_url": "https://...",
        "lastPanelLogin": "2024-06-01T00:00:00.000Z",
        "daysSinceLogin": 200,
        "neverLoggedIn": false
      }
    ],
    "staleRepos": [
      {
        "name": "old-repo",
        "visibility": "private",
        "lastPushed": "2024-01-15T00:00:00Z",
        "daysSincePush": 300,
        "archived": false
      }
    ],
    "thresholds": { "userDays": 90, "repoDays": 180 },
    "scannedAt": "2025-01-01T12:00:00.000Z"
  }
  ```

---

## Access Reviews

### `GET /api/access-reviews`

List all access review cycles with summary counts.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  [
    {
      "id": "cuid...",
      "name": "Q1 2025 Review",
      "status": "in_progress",
      "createdBy": "admin",
      "createdAt": "2025-01-01T00:00:00.000Z",
      "completedAt": null,
      "totalEntries": 50,
      "pending": 10,
      "confirmed": 35,
      "revoked": 5
    }
  ]
  ```

### `POST /api/access-reviews`

Create a new access review cycle. Automatically populates entries with all current org members.

- **Auth**: Required
- **Role**: `owner`
- **Request body**:
  ```json
  { "name": "Q1 2025 Review" }
  ```
  `name` is required (non-empty string).
- **Audit**: Logged as `create_access_review`
- **Response**: `200 OK`
  ```json
  { "id": "cuid...", "entryCount": 50 }
  ```
- **Errors**:
  - `400` -- "Review cycle name is required"
  - `403` -- "Requires owner role or higher"

### `GET /api/access-reviews/[id]`

Get a single access review cycle with all its entries.

- **Auth**: Required (any role)
- **URL params**: `id` -- review cycle ID
- **Response**: `200 OK` -- Full cycle object with `entries` array (each entry has `id`, `username`, `decision`, `notes`, `reviewedBy`, `reviewedAt`)
- **Errors**:
  - `404` -- "Review cycle not found"

### `PATCH /api/access-reviews/[id]`

Update a review cycle's status (complete or cancel).

- **Auth**: Required
- **Role**: `owner`
- **URL params**: `id` -- review cycle ID
- **Request body**:
  ```json
  { "status": "completed" }
  ```
  `status` must be `"completed"` or `"cancelled"`.
- **Audit**: Logged as `completed_access_review` or `cancelled_access_review`
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `400` -- "Status must be completed or cancelled"
  - `403` -- "Requires owner role or higher"

### `PATCH /api/access-reviews/[id]/entries/[entryId]`

Update a review entry's decision (confirm or revoke a member's access).

- **Auth**: Required
- **Role**: `owner`
- **URL params**: `id` -- review cycle ID, `entryId` -- entry ID
- **Request body**:
  ```json
  { "decision": "confirmed", "notes": "Access still needed" }
  ```
  `decision` must be `"confirmed"` or `"revoked"`. `notes` is optional (max 500 chars).
- **Audit**: Logged as `access_review_confirmed` or `access_review_revoked`
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `400` -- "Decision must be confirmed or revoked" or "Notes must be under 500 characters"
  - `404` -- "Entry not found in this review cycle"
  - `403` -- "Requires owner role or higher"

---

## Snapshots

### `GET /api/snapshots`

List all organization snapshots (metadata only).

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  [
    {
      "id": "cuid...",
      "name": "Snapshot 1/15/2025",
      "createdBy": "admin",
      "createdAt": "2025-01-15T00:00:00.000Z"
    }
  ]
  ```

### `POST /api/snapshots`

Create a new snapshot of the current org state (members, teams, repos, team memberships, team-repo access).

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**:
  ```json
  { "name": "Optional snapshot name" }
  ```
  `name` is optional (defaults to `"Snapshot {date}"`).
- **Audit**: Logged as `create_snapshot` (sensitive read)
- **Response**: `200 OK`
  ```json
  { "id": "cuid...", "name": "Snapshot 1/15/2025" }
  ```

### `DELETE /api/snapshots`

Delete a snapshot.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**:
  ```json
  { "snapshotId": "cuid..." }
  ```
- **Response**: `200 OK` -- `{ "success": true }`

### `GET /api/snapshots/compare`

Compare two snapshots and return a diff of members, teams, repos, and team membership changes.

- **Auth**: Required (any role)
- **Query params**:
  - `a` (string, required) -- first snapshot ID
  - `b` (string, required) -- second snapshot ID
- **Response**: `200 OK`
  ```json
  {
    "snapshotA": { "id": "...", "name": "...", "date": "..." },
    "snapshotB": { "id": "...", "name": "...", "date": "..." },
    "diff": {
      "members": { "added": [...], "removed": [...] },
      "teams": { "added": [...], "removed": [...] },
      "repos": { "added": [...], "removed": [...] },
      "membershipChanges": [{ "team": "...", "added": [...], "removed": [...] }]
    }
  }
  ```
- **Errors**:
  - `400` -- "Both snapshot IDs (a, b) required"
  - `404` -- "Snapshot not found"

---

## Export

### `GET /api/export`

Generate and download a report as CSV or JSON.

- **Auth**: Required
- **Role**: `admin` or higher
- **Query params**:
  - `type` (string, optional) -- `"members"` (default), `"teams"`, `"repos"`, `"access-matrix"`, `"audit"`, or `"full"`
  - `format` (string, optional) -- `"csv"` (default) or `"json"`
  - `from` (ISO date, optional) -- for audit exports, entries on or after
  - `to` (ISO date, optional) -- for audit exports, entries on or before
  - `activity` (string, optional) -- `"true"` to include activity data in member exports
- **Audit**: Logged as `export_data` (sensitive read)
- **Response**: `200 OK` -- File download with `Content-Disposition` header
  - Content-Type is `text/csv` or `application/json` depending on format
- **Errors**:
  - `400` -- "Invalid export type"
  - `403` -- "Requires admin role or higher"

---

## Bulk Operations

### `POST /api/bulk`

Execute bulk actions across multiple resources. Limited to 100 items per array.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body** -- varies by action:

  **`add_team_to_repos`** -- Add a team to multiple repos:
  ```json
  { "action": "add_team_to_repos", "teamSlug": "engineering", "repos": ["repo1", "repo2"], "permission": "push" }
  ```

  **`add_user_to_teams`** -- Add a user to multiple teams:
  ```json
  { "action": "add_user_to_teams", "username": "octocat", "teams": ["team1", "team2"], "role": "member" }
  ```
  `role` defaults to `"member"`, can be `"maintainer"`.

  **`remove_members`** -- Remove multiple members from the org:
  ```json
  { "action": "remove_members", "usernames": ["user1", "user2"] }
  ```

  **`change_team_repo_permissions`** -- Change a team's permission across multiple repos:
  ```json
  { "action": "change_team_repo_permissions", "teamSlug": "engineering", "repos": ["repo1", "repo2"], "permission": "maintain" }
  ```

- **Audit**: Logged per action type (e.g. `bulk_add_team_to_repos`, `bulk_add_user_to_teams`, `remove_member`, `bulk_change_permissions`)
- **Response**: `200 OK`
  ```json
  { "success": 5, "failed": 0, "total": 5 }
  ```
  `remove_members` also includes an `errors` array.
- **Errors**:
  - `400` -- "Bulk operations limited to 100 items", action-specific validation errors, or "Unknown bulk action"
  - `403` -- "Requires admin role or higher"

---

## Search

### `GET /api/search`

Search across members, teams, and repositories.

- **Auth**: Required (any role)
- **Query params**:
  - `q` (string, required) -- search query (minimum 2 characters)
- **Response**: `200 OK` -- Returns up to 5 results per category
  ```json
  {
    "members": [{ "login": "octocat", "avatar_url": "...", "role_name": "member" }],
    "teams": [{ "name": "Engineering", "slug": "engineering", "privacy": "closed" }],
    "repos": [{ "name": "my-repo", "visibility": "private" }]
  }
  ```
  Returns empty arrays if query is shorter than 2 characters.

---

## Offboarding

### `POST /api/offboard`

Offboard a user by removing them from all teams and optionally from the organization.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**:
  ```json
  { "username": "departing-user", "removeFromOrg": true }
  ```
  `username` is required. `removeFromOrg` controls whether to also remove from the org (not just teams).
- **Safety**: Cannot offboard GitHub org admins
- **Audit**: Logged as `offboard_user`
- **Response**: `200 OK`
  ```json
  {
    "results": [
      { "step": "Remove from team Engineering", "status": "success" },
      { "step": "Remove from organization", "status": "success" }
    ],
    "success": 3,
    "failed": 0
  }
  ```
- **Errors**:
  - `400` -- "Username required" or "Cannot offboard a GitHub org admin"
  - `403` -- "Requires admin role or higher"

---

## Onboarding Templates

### `GET /api/templates`

List all onboarding templates.

- **Auth**: Required (any role)
- **Response**: `200 OK`
  ```json
  [
    {
      "id": "lq1abc",
      "name": "Backend Engineer",
      "description": "Standard backend team setup",
      "teams": [
        { "slug": "backend", "role": "member" },
        { "slug": "all-engineers", "role": "member" }
      ]
    }
  ]
  ```

### `POST /api/templates`

Create a new onboarding template or apply an existing template to a user.

- **Auth**: Required
- **Role**: `admin` or higher

  **Create a template:**
  ```json
  {
    "name": "Backend Engineer",
    "description": "Standard backend team setup",
    "teams": [{ "slug": "backend", "role": "member" }]
  }
  ```
  `name` and `teams[]` are required.
  - **Response**: `200 OK` -- The created template object

  **Apply a template to a user:**
  ```json
  { "action": "apply", "templateId": "lq1abc", "username": "new-hire" }
  ```
  - **Audit**: Logged as `apply_onboarding_template`
  - **Response**: `200 OK` -- `{ "success": 3, "failed": 0, "total": 3 }`
  - **Errors**: `400` -- "templateId and username required", `404` -- "Template not found"

- **Errors**:
  - `400` -- "name and teams[] required"
  - `403` -- "Requires admin role or higher"

### `DELETE /api/templates`

Delete an onboarding template.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**:
  ```json
  { "templateId": "lq1abc" }
  ```
- **Response**: `200 OK` -- `{ "success": true }`
- **Errors**:
  - `400` -- "templateId required"
  - `403` -- "Requires admin role or higher"

---

## Backup

### `GET /api/backup`

Download a SQLite database backup file.

- **Auth**: Required
- **Role**: `owner`
- **Response**: `200 OK` -- Binary file download (`application/octet-stream`) with filename `gitpanel-backup-{date}.db`
- **Size limit**: 500 MB maximum
- **Errors**:
  - `403` -- "Requires owner role or higher"
  - `404` -- "Database file not found"
  - `413` -- "Database too large for download backup"
  - `500` -- "Failed to create backup"
