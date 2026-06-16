# Invitation Management

## Overview

The Invitations section shows all pending organization invitations and lets panel admins cancel them. Invitations are created when a member is invited (via the Members section) and remain pending until the invitee accepts or the invitation is cancelled.

## Listing Pending Invitations

Navigate to **Invitations** in the sidebar. The page displays a table with:

- **Invitee** -- the GitHub username or email of the invited user, with a link to their GitHub profile (opens in a new tab)
- **Role** -- the role assigned to the invitation (displayed as a badge)
- **Invited By** -- the GitHub username of the user who sent the invitation
- **Date** -- when the invitation was created
- **Cancel** button with confirmation dialog (admin+ only)

If there are no pending invitations, the table shows "No pending invitations."

## Cancelling an Invitation

Click the **Cancel** button next to an invitation (admin+ only). A confirmation dialog asks to confirm cancellation.

If the `cancel_invitation` action requires approval, the cancellation goes to the approval queue instead of executing immediately. The UI shows "Cancellation sent to approval queue."

On success, the invitation is removed from the list.

## Viewer Restrictions

Users with the `viewer` role can:
- View the list of pending invitations

Users with the `viewer` role cannot:
- Cancel invitations
- The cancel button is hidden in the UI, and the API enforces `admin` minimum role on the `DELETE /api/invitations` endpoint.

## API Endpoints

### `GET /api/invitations`

List all pending organization invitations.

- **Auth**: Required (any role)
- **Response**: Array of invitation objects with:
  - `id` (number) -- the GitHub invitation ID
  - `login` (string or null) -- invitee's GitHub username
  - `email` (string or null) -- invitee's email
  - `role` (string) -- assigned role
  - `created_at` (string) -- ISO timestamp
  - `inviter` (object or null) -- `{ "login": "username" }`

### `DELETE /api/invitations`

Cancel a pending invitation.

- **Auth**: Required
- **Role**: `admin` or higher
- **Request body**: `{ "invitationId": 12345 }`
- **Validation**: `invitationId` must be a positive number
- **Approval**: Checked for `cancel_invitation` action
- **Response**: `{ "success": true }` or `{ "pending": true, "approvalId": "..." }`
- **Audit**: Logged as `cancel_invitation` with target = invitation ID (as string)
- **Notification**: Discord webhook notified on success
- **Errors**:
  - `400` -- "invitationId (positive number) required"
  - `403` -- "Requires admin role or higher"
