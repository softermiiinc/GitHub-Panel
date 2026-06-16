# Panel Settings

## Overview

The Settings page allows organization owners to configure which actions require approval before execution and to manage panel user roles. Only users with the `owner` role (GitHub org admins) can modify settings and manage panel users.

## Accessing Settings

Navigate to **Settings** in the sidebar. All panel users can view the current settings, but only owners can modify them. Non-owners who attempt to save will receive a 403 error: `"Requires owner role or higher"`.

## Approval Action Configuration

The settings page displays a list of checkboxes, one for each configurable action:

| Action Key | Display Label |
|------------|---------------|
| `invite_member` | Invite Member |
| `remove_member` | Remove Member |
| `create_team` | Create Team |
| `delete_team` | Delete Team |
| `add_to_team` | Add to Team |
| `remove_from_team` | Remove from Team |
| `set_repo_access` | Set Repo Access |
| `cancel_invitation` | Cancel Invitation |
| `update_repo` | Make Repo Public (non-owner) |

Checked actions go to the approval queue instead of executing immediately. Unchecked actions execute immediately.

### Default Configuration

If no custom configuration has been saved, the defaults are:

- `remove_member` -- checked (requires approval)
- `delete_team` -- checked (requires approval)
- `update_repo` -- checked (requires approval; enables non-owner admins to request making a repo public)

All other actions execute immediately by default.

## Panel Users Management

The Settings page includes a **Panel Users** section that displays all users who have logged into the panel. This section is visible to all users but only owners can change roles.

### User List

The panel users table shows:

- **GitHub Username**
- **Name** (from GitHub profile)
- **Email** (from GitHub profile)
- **Effective Role** -- the resolved role (`owner`, `admin`, or `viewer`)
- **GitHub Org Admin** indicator -- whether the user is a GitHub org admin
- **Active** status
- **Last Login** timestamp
- **Role dropdown** (owner-only) -- to change a user's role

### How Roles Work

| Role | How Assigned | Description |
|------|-------------|-------------|
| **owner** | Automatic | GitHub org admins are always owners. This cannot be changed via the panel. |
| **admin** | Default | The default role for all non-owner org members. Can perform all write operations. |
| **viewer** | Manual | Set by an owner. Read-only access -- cannot perform write operations. |

### Changing Roles

Owners can change a user's role between `admin` and `viewer` using the role dropdown in the panel users table. The change takes effect on the user's next API request (role is resolved fresh on each request).

**Restrictions:**
- GitHub org admins cannot have their role changed -- they are always `owner`.
- Only users with the `owner` role can change other users' roles.
- The available role options are `admin` and `viewer` (not `owner` -- owner status comes from GitHub).

### Deactivating Users

Owners can toggle the `active` status of panel users. Setting a user to inactive immediately blocks all their API access (returns 403 `"Account deactivated"`), even if their JWT session is still valid.

## How Settings Are Stored

Settings are stored in the `PanelSettings` model as key-value pairs:

```prisma
model PanelSettings {
  id    String @id @default(cuid())
  key   String @unique
  value String
}
```

The approval configuration is stored under the key `approval_required_actions` with a JSON-encoded array as the value:

```json
["remove_member", "delete_team", "set_repo_access"]
```

### Settings Functions

- `getSetting(key)` -- retrieves a single setting value by key (returns `null` if not found)
- `setSetting(key, value)` -- upserts a setting (creates if new, updates if existing)
- `getAllSettings()` -- returns all settings as a `Record<string, string>`

### Approval Check Flow

When an API route calls `isApprovalRequired(action)`:

1. `getApprovalRequiredActions()` reads the `approval_required_actions` setting.
2. If the setting does not exist, returns the defaults: `["remove_member", "delete_team", "update_repo"]`.
3. If the setting exists, parses the JSON array.
4. Returns `true` if the action is in the array.

## API Endpoints

### `GET /api/settings`

Get all panel settings.

- **Auth**: Required (any role)
- **Response**: Object with key-value pairs, e.g. `{ "approval_required_actions": "[\"remove_member\",\"delete_team\",\"update_repo\"]" }`

### `PUT /api/settings`

Update a setting.

- **Auth**: Required
- **Role**: `owner`
- **Request body**: `{ "key": "approval_required_actions", "value": ["remove_member", "delete_team", "update_repo"] }`
- **Validation**: `key` must be a non-empty string. `value` is stored as a string; arrays/objects are JSON-serialized.
- **Response**: `{ "success": true }`
- **Errors**:
  - `400` -- "Key required"
  - `403` -- "Requires owner role or higher"

### `GET /api/panel-users`

List all panel users with their effective roles.

- **Auth**: Required (any role)
- **Audit**: Logged as `view_panel_users` (sensitive read)
- **Response**: Array of user objects with `id`, `githubUsername`, `name`, `email`, `role`, `active`, `lastLoginAt`, `effectiveRole`, `isGitHubOrgAdmin`

### `PUT /api/panel-users`

Update a user's role.

- **Auth**: Required
- **Role**: `owner`
- **Request body**: `{ "userId": "cuid...", "role": "viewer" }`
- **Validation**: `role` must be `"admin"` or `"viewer"`
- **Response**: `{ "success": true }`
- **Errors**:
  - `400` -- "userId and role (admin/viewer) required"
  - `403` -- "Requires owner role or higher" or "Cannot change role of GitHub org admins -- they are always owners"
  - `404` -- "User not found"
