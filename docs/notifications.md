# Discord Webhook Notifications

## Overview

The panel sends real-time notifications to a Discord channel via webhook URL. Notifications are sent for key actions to keep the organization owner informed of changes made through the panel.

## Setup

Set the `NOTIFY_WEBHOOK_URL` environment variable to your Discord webhook URL:

```
NOTIFY_WEBHOOK_URL=https://discord.com/api/webhooks/1234567890/abcdefg...
```

If `NOTIFY_WEBHOOK_URL` is not set, notifications are silently skipped (no errors).

### Creating a Discord Webhook

1. Open your Discord server settings.
2. Go to **Integrations > Webhooks**.
3. Click **New Webhook**.
4. Choose the channel for notifications.
5. Copy the webhook URL and set it as `NOTIFY_WEBHOOK_URL`.

## What Triggers Notifications

Notifications are sent for the following events:

### Direct Actions (on success)

| Action | Message Format |
|--------|---------------|
| Invite member | `"{user} invited {username} to the organization"` |
| Remove member | `"{user} removed {username} from the organization"` |
| Create team | `"{user} created team "{name}""` |
| Delete team | `"{user} deleted team "{slug}""` |
| Add to team | `"{user} added {username} to team "{slug}" as {role}"` |
| Remove from team | `"{user} removed {username} from team "{slug}""` |
| Set repo access (team) | `"{user} granted team "{slug}" {permission} access to {repo}"` |
| Remove repo access (team) | `"{user} removed team "{slug}" access to {repo}"` |
| Add collaborator | `"{user} added {username} as collaborator to {repo} with {permission} access"` |
| Remove collaborator | `"{user} removed collaborator {username} from {repo}"` |
| Update repo visibility | `"{user} changed {repo} visibility to {visibility}"` |
| Archive repo | `"{user} archived {repo}"` |
| Unarchive repo | `"{user} unarchived {repo}"` |
| Cancel invitation | `"{user} cancelled invitation {id}"` |

### Approval Events

| Event | Message Format |
|-------|---------------|
| Approval requested | `"{user} requested approval for {action} on {target}"` |
| Approval approved | `"{user} approved {action} on {target}"` |
| Approval rejected | `"{user} rejected {action} on {target}"` |

## Payload Format

The notification is sent as a Discord-compatible webhook payload:

```json
{
  "content": "**GitHub Org Panel Action**\n**Action:** {action}\n**Target:** {target}\n**Details:** {message}"
}
```

The message is formatted with Discord Markdown bold syntax. Special Markdown characters (`*`, `_`, `~`, `` ` ``, `|`, `\`) in the action, target, and message fields are escaped to prevent formatting issues.

## Implementation

The notification function is in `src/lib/notify.ts`:

```typescript
export async function notifyOwner(
  message: string,
  action: string,
  target: string
)
```

- Sends a POST request with `Content-Type: application/json` to the webhook URL
- Errors are caught and logged to the console but do not prevent the action from completing
- The notification is fire-and-forget: if it fails, the action still succeeds

## Notification Log

All webhook delivery attempts are logged to the `NotificationLog` table with status (`sent`, `failed`, `skipped`) and error details. View the log at the Notifications page in the panel. Failed notifications can be retried from the UI.
