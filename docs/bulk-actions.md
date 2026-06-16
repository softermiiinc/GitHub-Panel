# Bulk Actions

Perform operations across multiple items at once. Requires **admin** role or higher.

## Available Actions

### 1. Add Team to Repos

Grant a team access to multiple repositories in one operation.

- Select a team and permission level (Read, Triage, Write, Maintain, or Admin for owners)
- Search and select target repositories using checkboxes
- Click "Add to N repos" to execute

### 2. Add User to Teams

Add a single GitHub user to multiple teams at once.

- Enter the GitHub username and select a role (Member or Maintainer)
- Select target teams using checkboxes
- Click "Add to N teams" to execute

### 3. Remove Members

Remove multiple members from the organization.

- Search and select members (org owners are excluded from the list)
- A browser confirmation dialog appears before execution
- Each removal is individually audit-logged

### 4. Change Team Permissions

Update a team's permission level across multiple repositories.

- Select a team and the new permission level
- Search and select target repositories
- Click "Change N repos" to execute

## Size Limits

All bulk operations are limited to **100 items** per request. If any array parameter exceeds this limit, the API returns a 400 error.

## Results

Each bulk action returns a summary: `{ success, failed, total }`. The UI displays a toast with the outcome. Failed items do not stop the remaining operations -- each item is processed independently.

## API Reference

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| POST | `/api/bulk` | admin | Execute a bulk action |

The request body requires an `action` field plus action-specific parameters:

- `add_team_to_repos` -- `{ teamSlug, repos[], permission }`
- `add_user_to_teams` -- `{ username, teams[], role? }`
- `remove_members` -- `{ usernames[] }`
- `change_team_repo_permissions` -- `{ teamSlug, repos[], permission }`

All actions are audit-logged and trigger Discord notifications.
