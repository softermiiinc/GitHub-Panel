# Onboarding & Offboarding

## Onboarding Templates

Create reusable templates that define which teams a new member should join, then apply them in one click.

### Creating a Template

**Role required:** admin

1. Navigate to **Onboarding** and click "Create Template"
2. Enter a name (e.g., "Frontend Developer") and optional description
3. Select teams from the checklist and set each team role (Member or Maintainer)
4. Click "Create Template"

Templates are stored in `PanelSettings` as JSON under the `onboarding_templates` key.

### Applying a Template

1. On the template card, click "Apply to User"
2. Enter the GitHub username
3. Click "Apply" -- the system adds the user to each team defined in the template

The result shows how many teams were successfully joined. Each application is audit-logged and sends a Discord notification.

### Deleting a Template

Click the delete icon on the template card and confirm.

## Offboarding

Remove a departing member from all teams and optionally from the organization.

### Running an Offboard

**Role required:** admin

1. Navigate to **Offboarding**
2. Search and select a member (org owners are excluded)
3. Check or uncheck "Also remove from the organization" (checked by default)
4. Click "Offboard" and confirm the browser dialog

The system performs these steps in order:

1. Fetches all teams the user belongs to
2. Removes the user from each team individually
3. If selected, removes the user from the organization

### Results

After completion, a results card shows each step with a success or failure indicator. If any step fails, the remaining steps still execute. The full operation is audit-logged with counts of successes and failures.

Safety constraint: org owners cannot be offboarded.

### API Reference

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/api/templates` | any | List onboarding templates |
| POST | `/api/templates` | admin | Create a template or apply one (`{ action: "apply", templateId, username }`) |
| DELETE | `/api/templates` | admin | Delete a template (`{ templateId }`) |
| POST | `/api/offboard` | admin | Offboard a user (`{ username, removeFromOrg }`) |

### Quick Offboard from Member Page

The offboarding page accepts a `?user=username` query parameter, allowing other pages to link directly to offboarding with a member pre-selected.
