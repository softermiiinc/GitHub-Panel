# Approval Workflow

## Overview

The approval workflow adds a review gate to sensitive actions. When an action is configured to require approval, it is not executed immediately. Instead, it is placed in a pending queue where a different admin-or-above user can approve (execute) or reject it.

## How It Works

1. A panel user (with `admin` or `owner` role) performs an action (e.g., remove a member).
2. The API route checks `isApprovalRequired(action)` against the configured approval-required actions.
3. If approval is required:
   - A `PendingApproval` record is created with status `"pending"`.
   - A duplicate check runs first: if a pending approval already exists for the same action + target, the request is rejected with an error.
   - An audit log entry is created with status `"pending_approval"`.
   - A Discord notification is sent: `"{user} requested approval for {action} on {target}"`.
   - The API returns `{ "pending": true, "approvalId": "..." }`.
   - The UI shows an info message that the action was sent to the approval queue.
4. If approval is not required, the action executes immediately as normal.

## Self-Approval Prevention

A user **cannot approve or reject their own request**. If the reviewer's `panelUserId` matches the `requestedBy` field on the approval, both `executeApproval()` and `rejectApproval()` throw an error: `"Cannot approve your own request"` / `"Cannot reject your own request"`.

This ensures that at least two people are involved in any approval-gated action.

## Duplicate Approval Prevention

Before creating a new `PendingApproval`, the system checks for an existing pending approval with the same `action` and `target`. If one exists, the request is rejected with: `"A pending approval already exists for {action} on {target}"`.

This prevents the same action from being queued multiple times.

## Default Approval-Required Actions

By default, three actions require approval:

- `remove_member` -- removing a member from the organization
- `delete_team` -- deleting a team
- `update_repo` -- making a repository public (non-owner admins go through this approval path)

These defaults are defined in `src/lib/approvals.ts` as `DEFAULT_APPROVAL_ACTIONS` and are used when no custom configuration has been saved.

## All Configurable Actions

The following actions can be toggled on or off for approval requirement via the Settings page:

| Action Key | Label | Description |
|------------|-------|-------------|
| `invite_member` | Invite Member | Inviting a new member to the org |
| `remove_member` | Remove Member | Removing a member from the org |
| `create_team` | Create Team | Creating a new team |
| `delete_team` | Delete Team | Deleting a team |
| `add_to_team` | Add to Team | Adding a member to a team |
| `remove_from_team` | Remove from Team | Removing a member from a team |
| `set_repo_access` | Set Repo Access | Adding/removing team repo access or collaborators |
| `cancel_invitation` | Cancel Invitation | Cancelling a pending invitation |
| `update_repo` | Make Repo Public (non-owner) | Non-owner admins making a repo public |

## Who Can Approve

Only users with the `admin` or `owner` role can approve or reject pending approvals. The API endpoints `POST /api/approvals/[id]/approve` and `POST /api/approvals/[id]/reject` both enforce `assertMinRole(session.userRole, "admin")`. Viewers cannot approve or reject.

Additionally, the reviewer must be a different person than the requester (self-approval is blocked).

## Approval Queue (UI)

Navigate to **Approvals** in the sidebar. The page shows a filterable table:

### Status Filters

Buttons to filter by: **Pending**, **Approved**, **Rejected**, **All**. Default view is **Pending**.

### Table Columns

- **Time** -- when the approval was requested
- **Requested By** -- GitHub username of the requester
- **Action** -- the action type (e.g., `remove_member`)
- **Target** -- what the action targets (e.g., username, team slug)
- **Status** -- badge showing `pending`, `approved`, `rejected`, or `failed`
- **Actions** -- for pending items: **Approve** and **Reject** buttons (each with confirmation dialog). Only visible to admin+ users. The buttons are hidden if the current user is the requester (self-approval is not possible).

### Pending Count Badge

The sidebar shows a red badge on the **Approvals** nav item with the count of pending approvals. This count refreshes every 30 seconds.

## Approval Execution Flow

When an admin clicks **Approve**:

1. `POST /api/approvals/[id]/approve` is called.
2. Role check: `assertMinRole(session.userRole, "admin")`.
3. `executeApproval(id, reviewerId)` runs:
   - Verifies the approval exists and has status `"pending"`.
   - Verifies the reviewer is not the requester (self-approval block).
   - Updates status to `"approved"` with `reviewedBy` and `reviewedAt`.
   - Calls `dispatchAction(action, target, details)` to execute the stored action.
   - On success: audit log entry with status `"success"`.
   - On failure: status updated to `"failed"`, audit log entry with status `"failed"` and error details.
4. A Discord notification is sent: `"{user} approved {action} on {target}"`.

The `dispatchAction` function maps action names to actual GitHub API calls:

- `invite_member` calls `inviteMember(target)`
- `remove_member` calls `removeMember(target)`
- `create_team` calls `createTeam(target, details.description, details.privacy)`
- `delete_team` calls `deleteTeam(target)`
- `add_to_team` calls `addTeamMember(details.slug, details.username, details.role)`
- `remove_from_team` calls `removeTeamMember(details.slug, details.username)`
- `set_repo_access` handles multiple sub-cases (add/remove team repo, add/remove collaborator)
- `cancel_invitation` calls `cancelInvitation(Number(target))`
- `update_repo` calls `updateRepoVisibility(target, details.visibility !== "public")`

## Rejection Flow

When an admin clicks **Reject**:

1. `POST /api/approvals/[id]/reject` is called.
2. Role check: `assertMinRole(session.userRole, "admin")`.
3. `rejectApproval(id, reviewerId)` runs:
   - Verifies the approval exists and has status `"pending"`.
   - Verifies the reviewer is not the requester (self-rejection block).
   - Updates status to `"rejected"` with `reviewedBy` and `reviewedAt`.
   - Creates an audit log entry with status `"failed"`.
4. A Discord notification is sent: `"{user} rejected {action} on {target}"`.

The underlying action is **not** executed.

## Approval Status Lifecycle

```
pending → approved (action executed successfully)
pending → failed   (action approved but execution failed)
pending → rejected (action not executed)
```

## API Endpoints

### `GET /api/approvals`

List approvals with optional status filter.

- **Auth**: Required (any role)
- **Query params**: `?status=pending` (optional, filters by status)
- **Response**: Array of approval objects with `id`, `action`, `target`, `details`, `requestedBy`, `requester` (with `githubUsername` and `name`), `status`, `reviewedBy`, `reviewedAt`, `createdAt`

### `POST /api/approvals/[id]/approve`

Approve and execute a pending action.

- **Auth**: Required
- **Role**: `admin` or higher
- **Self-approval**: Blocked (reviewer must differ from requester)
- **Response**: `{ "success": true }`
- **Side effects**: Executes the stored GitHub action, creates audit log, sends Discord notification
- **Errors**:
  - `403` -- "Requires admin role or higher"
  - `500` -- "Approval not found or already processed", "Cannot approve your own request", or GitHub API error

### `POST /api/approvals/[id]/reject`

Reject a pending action without executing it.

- **Auth**: Required
- **Role**: `admin` or higher
- **Self-rejection**: Blocked (reviewer must differ from requester)
- **Response**: `{ "success": true }`
- **Side effects**: Creates audit log with status `"failed"`, sends Discord notification
- **Errors**:
  - `403` -- "Requires admin role or higher"
  - `500` -- "Approval not found or already processed" or "Cannot reject your own request"
