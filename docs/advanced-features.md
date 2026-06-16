# Advanced Features

## Branch Protection

Admins can view and edit branch protection rules from any repo's detail page. The form supports:

- Require pull request reviews (configurable approval count 1-6, dismiss stale reviews)
- Require status checks to pass (with strict up-to-date requirement)
- Include administrators
- Require linear history
- Allow force pushes
- Allow deletions

Owners can also remove branch protection entirely. Changes are audit-logged.

**API:** `GET/PUT/DELETE /api/repos/[name]/branches/[branch]/protection` (admin for GET/PUT, owner for DELETE)

## Repository Creation

Admins can create new org repositories. Required fields: name (max 100 chars) and visibility (public, private, internal). Optional: description (max 500 chars), auto-init with README, .gitignore template, license template.

Only owners can create **public** repositories; admins are limited to private and internal.

**API:** `POST /api/repos` (admin)

## Database Backup

Two backup mechanisms are available:

- **Manual download:** Owners can download the SQLite database from `GET /api/backup`. Limited to 500 MB. Uses `sqlite3 .backup` for a consistent snapshot.
- **Automatic S3 backup:** When enabled in Settings and `BACKUP_S3_BUCKET` is configured, a cron job runs daily at 3:00 AM, creates a backup, and uploads it to S3.

## Scheduled Reports

A weekly organization report is sent every Monday at 9:00 AM via Discord webhook. Enable it in Settings by setting `report_enabled` to true. The report covers the past 7 days and includes:

- New and removed members
- Permission changes
- Pending approvals count
- Total audit log actions

Configure a custom webhook URL with the `report_webhook_url` setting, or it falls back to `NOTIFY_WEBHOOK_URL`.

## PAT Health Monitoring

The app tracks the expiry status of your GitHub Personal Access Token:

- **Dashboard warning banner** (owner only): amber for 14 days, red for 7 days, critical for expired
- **Daily cron (8AM)**: sends Discord alert when PAT is approaching expiry
- **API**: `GET /api/security/pat` (owner only)

Expiry is detected automatically from GitHub's response headers. For PATs without a GitHub expiry, set `PAT_CREATED_AT` (ISO date) and `PAT_MAX_AGE_DAYS` (default 90) as env vars.

## Keyboard Shortcuts

Press `g` followed by a letter to navigate quickly:

| Shortcut | Destination |
|----------|-------------|
| `g d` | Dashboard |
| `g m` | Members |
| `g t` | Teams |
| `g r` | Repos |
| `g a` | Approvals |
| `g s` | Settings |
| `g n` | Notifications |
| `g e` | Export |
| `g i` | Invitations |
| `g o` | Onboarding |

Shortcuts are disabled when focus is in an input, textarea, or select element.

## Command Palette

Press `Cmd+K` (or `Ctrl+K`) to open the command palette. Type at least 2 characters to search across members, teams, and repos. Use arrow keys to navigate results and Enter to open. When the search field is empty, the palette displays all available keyboard shortcuts.

## Auto-Refresh Polling

Pages that use the `usePolling` hook support automatic data refresh every 30 seconds. Toggle it with the "Auto ON/OFF" button in the page header. The setting is stored in `localStorage` under `polling_enabled` and persists across sessions.

## Dashboard Customization

Click "Customize" on the dashboard to show or hide individual widgets. Available widgets: Stat Cards, API Rate Limit, Activity Today, Organization Info, Activity Charts, and Recent Audit Log. Preferences are stored in `localStorage`.
