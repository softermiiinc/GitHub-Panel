# Outside Collaborators

Manage external collaborators who have access to specific repositories in your organization but are not org members.

## Overview

The Collaborators page lists all outside collaborators across every repository in the organization. Admins can remove individual collaborators or select multiple for bulk removal.

## Viewing Collaborators

Navigate to **Collaborators** in the sidebar. The page displays each collaborator's avatar, username, and a link to their GitHub profile. Use the search box to filter by username.

All authenticated panel users (viewer and above) can view outside collaborators.

## Removing Collaborators

**Role required:** admin or owner

- **Single removal:** Click the "Remove" button next to any collaborator and confirm in the dialog. This removes them from all repositories in the organization.
- **Bulk removal:** Check the boxes next to multiple collaborators (or use the header checkbox to select all visible). A "Remove N selected" button appears in the page header. Confirm to remove all selected collaborators sequentially.

Every removal is audit-logged and triggers a Discord notification to the org owner.

## API Reference

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/api/collaborators` | any | List all outside collaborators |
| DELETE | `/api/collaborators` | admin | Remove a collaborator (`{ username }`) |

## Notes

- Removing an outside collaborator revokes their access to all repositories in the organization.
- The safety module prevents removing the org owner.
- There is no "add collaborator" flow in the panel; collaborators are added directly on GitHub at the repository level.
