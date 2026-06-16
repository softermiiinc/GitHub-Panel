# Team Management

## Overview

The Teams section lets panel users list, create, update, and delete GitHub organization teams. Each team has a detail page with tabs for managing team members and team repository access. Write operations require `admin` role or higher. Viewers have read-only access.

## Listing Teams

Navigate to **Teams** in the sidebar. Teams are displayed as cards in a responsive grid (up to 3 columns). Each card shows:

- **Team name** (linked to team detail page)
- **Description**
- **Privacy** level (`closed` or `secret`)
- **Member count**
- **Repo count**

## Creating a Team

Click **Create Team** on the teams page (admin+ only). An inline form appears with:

- **Team name** (required)
- **Description** (optional)
- **Privacy**: radio buttons for `Visible` (`closed`) or `Secret` (`secret`). Default is `closed`.

If the `create_team` action requires approval, the creation goes to the approval queue.

## Team Detail Page

Click a team card to navigate to `/teams/[slug]`. The page has two tabs:

### Members Tab

- Lists all team members with avatar, username, and role badge (`member` or `maintainer`)
- **Add member** (admin+ only): Form with username input and role selector (`Member` or `Maintainer`)
- **Remove member** (admin+ only): Confirmation dialog per member

### Repos Tab

- Lists all repositories the team has access to, with permission level badge
- **Add repo** (admin+ only): Form with repo name input and permission selector (`Pull`, `Triage`, `Push`, `Maintain`)
- **Permission change dropdown** (admin+ only): Change the permission level for an existing team-repo association
- **Remove repo** (admin+ only): Confirmation dialog per repo

Permission levels displayed are derived from the GitHub API response: `admin`, `maintain`, `push`, `triage`, or `pull`.

### Update Team

The team detail page includes an **Edit** section (admin+ only) for updating:
- Team name
- Description
- Privacy (`closed` or `secret`)

The `PATCH /api/teams/[slug]` endpoint handles updates. Changes are logged as `update_team` in the audit log.

### Delete Team

A **Delete Team** button (admin+ only) with confirmation dialog is available on the team detail page. If `delete_team` requires approval (enabled by default), the deletion goes to the approval queue.

## Viewer Restrictions

Users with the `viewer` role can:
- View the team list
- View team detail pages (members and repos tabs)

Users with the `viewer` role cannot:
- Create teams
- Update team settings (name, description, privacy)
- Delete teams
- Add or remove team members
- Add, remove, or change permissions for team repos
- All write controls are hidden in the UI, and the API enforces role checks.

## API Endpoints

### `GET /api/teams`

List all organization teams.

- **Auth**: Required (any role)
- **Response**: Array of team objects with `slug`, `name`, `description`, `privacy`, `members_count`, `repos_count`

### `POST /api/teams`

Create a new team.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**: `{ "name": "my-team", "description": "Optional", "privacy": "closed" }`
- **Validation**: `name` is required. `privacy` must be `"closed"` or `"secret"` (defaults to `"closed"`).
- **Approval**: Checked for `create_team` action
- **Response**: GitHub API team data, or `{ "pending": true, "approvalId": "..." }`
- **Audit**: Logged as `create_team`
- **Notification**: Discord webhook notified on success

### `PATCH /api/teams/[slug]`

Update team name, description, or privacy.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**: `{ "name": "new-name", "description": "New desc", "privacy": "secret" }` (all fields optional)
- **Response**: Updated GitHub team data
- **Audit**: Logged as `update_team` with details containing the updated fields

### `DELETE /api/teams/[slug]`

Delete a team.

- **Auth**: Required
- **Role**: `admin` or higher
- **Approval**: Checked for `delete_team` action (enabled by default)
- **Response**: `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Audit**: Logged as `delete_team`
- **Notification**: Discord webhook notified on success

### `GET /api/teams/[slug]/members`

List members of a specific team.

- **Auth**: Required (any role)
- **Response**: Array of member objects with `login`, `avatar_url`, `role_name`

### `PUT /api/teams/[slug]/members`

Add a member to a team.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**: `{ "username": "octocat", "role": "member" }`
- **Validation**: `username` required. `role` must be `"member"` or `"maintainer"` (defaults to `"member"`).
- **Approval**: Checked for `add_to_team` action
- **Response**: GitHub membership data, or `{ "pending": true, "approvalId": "..." }`
- **Audit**: Logged as `add_to_team` with target `{slug}/{username}`
- **Notification**: Discord webhook notified on success

### `DELETE /api/teams/[slug]/members/[username]`

Remove a member from a team.

- **Auth**: Required
- **Role**: `admin` or higher
- **Approval**: Checked for `remove_from_team` action
- **Response**: `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Audit**: Logged as `remove_from_team` with target `{slug}/{username}`
- **Notification**: Discord webhook notified on success

### `GET /api/teams/[slug]/repos`

List repositories the team has access to.

- **Auth**: Required (any role)
- **Response**: Array of repo objects with `name`, `visibility`, `permissions`, `role_name`

### `PUT /api/teams/[slug]/repos`

Add a repository to a team with a specific permission level.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**: `{ "repo": "my-repo", "permission": "push" }`
- **Validation**: `repo` required. `permission` validated by `assertRepoPermissionAllowed` -- must be one of `pull`, `triage`, `push`, `maintain`. The `admin` permission is blocked.
- **Approval**: Checked for `set_repo_access` action
- **Response**: `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Audit**: Logged as `set_repo_access` with target `{slug}/{repo}`
- **Notification**: Discord webhook notified on success

### `DELETE /api/teams/[slug]/repos/[name]`

Remove a repository from a team.

- **Auth**: Required
- **Role**: `admin` or higher
- **Approval**: Checked for `set_repo_access` action
- **Response**: `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Audit**: Logged as `set_repo_access` with details `{ "action": "removed" }`
- **Notification**: Discord webhook notified on success
