# Repository Management

## Overview

The Repos section lets panel users browse all organization repositories, view repository details, manage collaborators and team access, toggle visibility, and archive/unarchive repositories. Write operations require `admin` role or higher; making a repo public requires the `owner` role. Viewers have read-only access.

## Listing Repositories

Navigate to **Repos** in the sidebar. Repositories are displayed in a searchable table (via the `RepoTable` component) showing:

- **Repository name** (clickable, links to repo detail page)
- **Visibility** (`public` or `private`)
- **Description**
- **Last updated** date

Repos are sorted by last updated (most recent first), as configured in the GitHub API call.

## Repository Detail Page

Click a repository name to navigate to `/repos/[name]`. The page shows:

### Visibility Toggle

- Displays current visibility as a badge (`public` or `private`)
- **Make Public** / **Make Private** button to toggle visibility
- **Owners** can make a repo public directly.
- **Non-owner admins** can make a repo public only if the `update_repo` action is configured to require approval. In that case, the request goes to the approval queue. If approval is not configured for this action, non-owner admins are blocked.
- Making a repo private requires `admin` role
- Logged as `update_repo` in the audit log

### Archive / Unarchive

- Displays current status as a badge (`active` or `archived`)
- **Archive** / **Unarchive** button to toggle archive state (admin+ only)
- Logged as `archive_repo` or `unarchive_repo` in the audit log

### Teams with Access

A table showing all teams that have access to this repository, with:

- **Team name** (linked to team detail page)
- **Permission** level badge

Team access is fetched via `GET /api/repos/[name]/teams`.

### Collaborators

A table of direct collaborators (outside collaborators and org members added directly) with:

- **Avatar and username**
- **Permission** level badge (`admin`, `maintain`, `push`, `triage`, or `pull`)
- **Permission change dropdown** (admin+ only) -- to change a collaborator's permission level
- **Remove** button with confirmation dialog (admin+ only)

**Add collaborator** form (admin+ only) with:

- Username input
- Permission selector: `Pull`, `Triage`, `Push`, `Maintain`
- The `admin` permission is blocked by the `assertRepoPermissionAllowed` safety check

If the `set_repo_access` action requires approval, adding or removing collaborators goes to the approval queue.

## Viewer Restrictions

Users with the `viewer` role can:
- View the repository list
- View repository detail pages (visibility, teams, collaborators)

Users with the `viewer` role cannot:
- Change repository visibility
- Archive/unarchive repositories
- Add or remove collaborators
- All write controls are hidden in the UI, and the API enforces role checks.

## API Endpoints

### `GET /api/repos`

List all organization repositories.

- **Auth**: Required (any role)
- **Response**: Array of repo objects with `name`, `visibility`, `description`, `updated_at`, `archived`, and other GitHub fields
- **Sorting**: By `updated` (most recent first)

### `PATCH /api/repos/[name]`

Update repository visibility or archive status.

- **Auth**: Required
- **Role**: `admin` for making private and archiving; `owner` for making public directly, or `admin` with approval flow
- **Request body**: `{ "visibility": "private" }` and/or `{ "archived": true }`
- **Visibility**: Set to `"public"` (owner directly, or admin via approval if `update_repo` is approval-required) or `"private"` (admin+). Logged as `update_repo`.
- **Archive**: Set to `true` or `false` (admin+). Logged as `archive_repo` or `unarchive_repo`.
- **Response**: `{ "success": true }`
- **Notification**: Discord webhook notified on success

### `GET /api/repos/[name]/collaborators`

List all collaborators for a repository.

- **Auth**: Required (any role)
- **Response**: Array of collaborator objects with `login`, `avatar_url`, `role_name`, `permissions`

### `PUT /api/repos/[name]/collaborators`

Add an outside collaborator to a repository.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**: `{ "username": "octocat", "permission": "push" }`
- **Validation**: `username` required. `permission` validated by `assertRepoPermissionAllowed` -- must be `pull`, `triage`, `push`, or `maintain`. The `admin` permission is blocked.
- **Approval**: Checked for `set_repo_access` action
- **Response**: `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Audit**: Logged as `set_repo_access` with target `{repo}/{username}` and details `{ "type": "collaborator" }`
- **Notification**: Discord webhook notified on success

### `DELETE /api/repos/[name]/collaborators/[username]`

Remove a collaborator from a repository.

- **Auth**: Required
- **Role**: `admin` or higher
- **Approval**: Checked for `set_repo_access` action
- **Response**: `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Audit**: Logged as `set_repo_access` with details `{ "action": "removed_collaborator", "type": "collaborator" }`
- **Notification**: Discord webhook notified on success

### `GET /api/repos/[name]/teams`

List all teams with access to a repository.

- **Auth**: Required (any role)
- **Response**: Array of team objects with `slug`, `name`, `permission`
