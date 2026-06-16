# Member Management

## Overview

The Members section lets panel users view all organization members, invite new members (admin+), remove existing members (admin+), and view each member's team memberships and repository access. All write actions are audit-logged and optionally subject to the approval workflow. Viewers have read-only access.

## Listing Members

Navigate to **Members** in the sidebar. The page fetches all org members via `GET /api/members` and displays them in a table with:

- **Avatar** (from GitHub)
- **Username** (clickable, links to member detail page)
- **Role** -- either `admin` (org owner) or `member`. The role is fetched per-member using the GitHub membership API.
- **Remove** button (with confirmation dialog) -- visible only to admin+ users

The role display uses the GitHub organization membership role: `admin` means the user is an organization owner, `member` means a regular member.

## Inviting Members

Click **Invite Member** on the members page to navigate to `/members/invite`. This button is only visible to admin+ users.

The invite form supports both single and bulk invitations:

- Enter one username, or multiple usernames separated by commas or newlines
- Each username is validated against the regex: `^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$`
- Invitations are sent sequentially, with per-username status feedback (success, error, or pending approval)
- New members are always invited with the `member` role (never `admin`)

If the `invite_member` action requires approval, the invitation goes to the approval queue instead of executing immediately. The UI shows a "Sent to approval queue" message.

## Removing Members

Click the **Remove** button next to any member. A confirmation dialog appears.

Safety constraint: Organization owners (GitHub org admins) cannot be removed. The `assertNotRemovingOwner` check queries the GitHub API to verify the target user's org role before any removal attempt.

If the `remove_member` action requires approval, the removal goes to the approval queue. By default, `remove_member` is one of the actions that requires approval.

## Member Detail Page

Click a member's username to navigate to `/members/[username]`. This page shows:

- **Avatar and username** with role badge

### Teams Tab

A table of all teams the member belongs to, with team name (linked to team detail) and privacy level. Fetched via `GET /api/members/[username]/teams`.

### Repository Access Tab

A comprehensive view of all repositories the member has access to, showing:

- **Repository name**
- **Permission level** (admin, maintain, push, triage, pull)
- **Access source** -- how the user got access:
  - **Direct** -- added as a direct collaborator
  - **Team: {team-name}** -- inherited via team membership

This view is fetched via `GET /api/members/[username]/repos`. Accessing this data is logged as a sensitive read (`view_member_access` in the audit log).

## Viewer Restrictions

Users with the `viewer` role can:
- View the member list
- View member detail pages (teams and repo access)

Users with the `viewer` role cannot:
- Invite new members
- Remove members
- The invite button and remove buttons are hidden in the UI, and the API enforces `admin` minimum role on write endpoints.

## API Endpoints

### `GET /api/members`

List all organization members with their roles.

- **Auth**: Required (any role)
- **Response**: Array of member objects with `login`, `avatar_url`, `role_name` (`"admin"` or `"member"`)

### `POST /api/members`

Invite a new member to the organization.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**: `{ "username": "octocat" }`
- **Validation**: Username must match GitHub username regex
- **Safety**: `assertNotPromotingToOwner("member")` is called (always passes since role is always `"member"`)
- **Approval**: Checked for `invite_member` action
- **Response**: GitHub API membership data, or `{ "pending": true, "approvalId": "..." }` if approval required
- **Audit**: Logged as `invite_member` with target = username
- **Notification**: Discord webhook notified on success

### `DELETE /api/members/[username]`

Remove a member from the organization.

- **Auth**: Required
- **Role**: `admin` or higher
- **Safety**: `assertNotRemovingOwner(username)` -- queries GitHub API, blocks if user is an org admin
- **Approval**: Checked for `remove_member` action (enabled by default)
- **Response**: `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Audit**: Logged as `remove_member` with target = username
- **Notification**: Discord webhook notified on success

### `GET /api/members/[username]/teams`

List all teams a specific user belongs to.

- **Auth**: Required (any role)
- **Response**: Array of team objects with `slug`, `name`, `privacy`
- **Implementation**: Fetches all org teams, then checks membership for each team in parallel

### `GET /api/members/[username]/repos`

List all repos a user has access to with inheritance information.

- **Auth**: Required (any role)
- **Audit**: Logged as `view_member_access` (sensitive read)
- **Response**: Array of repo access objects showing repository name, permission, and access source (team vs direct)
