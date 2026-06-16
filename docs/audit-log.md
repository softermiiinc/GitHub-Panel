# Audit Log

## Overview

Every action performed through the panel is recorded in the audit log. This provides a complete history of who did what, when, and whether it succeeded. The audit log is stored in the SQLite database via the `AuditLog` model.

## What Gets Logged

Every API action creates an audit log entry, including:

- **Successful actions** (status: `success`)
- **Failed actions** (status: `failed`, with error details)
- **Actions sent to approval queue** (status: `pending_approval`)
- **Approved actions** (logged again with status `success` when executed)
- **Rejected actions** (logged with status `failed`)
- **Sensitive reads** (status: `success`, logged via `logSensitiveRead`)

### Logged Action Types

| Action | Trigger | Label |
|--------|---------|-------|
| `invite_member` | Inviting a member to the organization | Invite Member |
| `remove_member` | Removing a member from the organization | Remove Member |
| `create_team` | Creating a team | Create Team |
| `update_team` | Updating team name/description/privacy | Update Team |
| `delete_team` | Deleting a team | Delete Team |
| `add_to_team` | Adding a member to a team | Add to Team |
| `remove_from_team` | Removing a member from a team | Remove from Team |
| `set_repo_access` | Adding/removing team repo access or collaborator access | Set Repo Access |
| `update_repo` | Changing repository visibility | Update Repo |
| `archive_repo` | Archiving a repository | Archive Repo |
| `unarchive_repo` | Unarchiving a repository | Unarchive Repo |
| `cancel_invitation` | Cancelling a pending invitation | Cancel Invitation |
| `view_member_access` | Viewing a member's repo access map (sensitive read) | View Member Access |
| `view_panel_users` | Viewing the panel users list (sensitive read) | View Panel Users |

### Sensitive Read Auditing

The `logSensitiveRead()` function (`src/lib/audit.ts`) logs access to sensitive data without blocking the response. It is fire-and-forget: the audit entry is created asynchronously, and any failure is caught and logged to the console without affecting the API response.

Sensitive reads currently tracked:

| Action | Trigger |
|--------|---------|
| `view_member_access` | `GET /api/members/[username]/repos` -- viewing a member's full repo access map |
| `view_panel_users` | `GET /api/panel-users` -- viewing the list of all panel users with roles |

### Entry Fields

Each audit log entry contains:

- `id` -- unique identifier (cuid)
- `action` -- the action type string
- `target` -- what was acted on (username, team slug, repo name, or composite like `team-slug/username`)
- `details` -- optional JSON string with extra context (e.g., error message, permission level, approval ID)
- `status` -- `"success"`, `"failed"`, or `"pending_approval"`
- `panelUserId` -- FK to the `PanelUser` who performed the action
- `createdAt` -- timestamp

## Viewing the Audit Log

### Dashboard (Recent Activity)

The dashboard home page (`/`) includes a **Recent Activity** section showing the 10 most recent audit log entries via the `AuditLogTable` component with `limit={10}`. Filters are hidden in this compact view.

### Full Audit Log Page

Navigate to **Audit Log** in the sidebar to see the complete audit log at `/audit`. This page shows the full `AuditLogTable` with filtering capabilities.

## Filtering

The audit log table supports filters (shown on the full audit log page, hidden on the dashboard):

- **Action** -- text input to filter by exact action type (e.g., `remove_member`)
- **Target** -- text input to filter by target (substring match using `contains`)
- **From date** -- date picker for start of date range
- **To date** -- date picker for end of date range (end-of-day inclusive, appends `T23:59:59`)

Filters are debounced at 400ms to avoid excessive API calls while typing.

### Date Range Filter

The date range filter allows narrowing results to a specific time window:

- **From**: Only entries created on or after this date
- **To**: Only entries created on or before this date (inclusive, end-of-day)
- Both fields are optional and can be used independently or together
- The API passes `from` and `to` as ISO date strings; the `to` date gets `T23:59:59` appended for end-of-day inclusivity

### Table Columns

- **Time** -- formatted timestamp
- **User** -- panel user's name (or GitHub username if name not set)
- **Action** -- human-readable action label in an outline badge
- **Target** -- the target string
- **Status** -- colored badge: green for `success`, red for `failed`, yellow for `pending_approval`

## Database Schema

```prisma
model AuditLog {
  id          String   @id @default(cuid())
  action      String
  target      String
  details     String?
  status      String
  panelUserId String
  panelUser   PanelUser @relation(fields: [panelUserId], references: [id])
  createdAt   DateTime  @default(now())
}
```

## API Endpoint

### `GET /api/audit`

List audit log entries with optional filters.

- **Auth**: Required (any role)
- **Query params**:
  - `action` (string, optional) -- exact match on action type
  - `target` (string, optional) -- substring match on target
  - `from` (ISO date string, optional) -- entries on or after this date
  - `to` (ISO date string, optional) -- entries on or before this date (end-of-day)
  - `limit` (number, optional) -- max entries to return (capped at 200, default 50)
  - `offset` (number, optional) -- pagination offset (default 0)
- **Response**: Array of audit log objects, each including `panelUser: { name, githubUsername }`
- **Ordering**: Most recent first (`createdAt: "desc"`)
