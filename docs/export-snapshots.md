# Export & Snapshots

## Data Export

Download organization data as CSV or JSON files. Requires **admin** role.

### Export Types

| Type | Description |
|------|-------------|
| `members` | Username and role for all org members. Add `?activity=true` to include commit, PR, and issue counts per member (slower). |
| `teams` | Team name, slug, privacy, description, member list, and repo list. |
| `repos` | Repo name, visibility, archived status, description, last updated, and assigned teams with permissions. |
| `access-matrix` | Full mapping of username to repo to permission, resolved through team memberships. |
| `audit` | Audit log entries. Supports `?from=YYYY-MM-DD&to=YYYY-MM-DD` date filtering. Up to 10,000 entries. |
| `full` | Combined snapshot of all the above. JSON format merges everything into one file; CSV format returns a JSON object containing multiple CSV strings. |

### Formats

- **CSV** -- includes formula injection protection (prefixes dangerous characters with `'`)
- **JSON** -- pretty-printed with `exported_at` timestamp

### API

`GET /api/export?type=members&format=csv`

All exports are logged as sensitive reads in the audit log.

## Organization Snapshots

Snapshots capture the current state of members, teams, and repos in the database for later comparison.

### Creating a Snapshot

**Role required:** admin

Send `POST /api/snapshots` with an optional `{ name }`. The system fetches all current org members, teams (with their members and repo assignments), and repositories, then stores the data as a JSON blob in the `OrgSnapshot` table.

### Listing Snapshots

`GET /api/snapshots` returns all snapshots ordered by creation date (newest first), showing id, name, creator, and timestamp.

### Deleting a Snapshot

**Role required:** admin

Send `DELETE /api/snapshots` with `{ snapshotId }`.

### API Reference

| Method | Endpoint | Role | Description |
|--------|----------|------|-------------|
| GET | `/api/export` | admin | Download export file |
| GET | `/api/snapshots` | any | List all snapshots |
| POST | `/api/snapshots` | admin | Create a new snapshot |
| DELETE | `/api/snapshots` | admin | Delete a snapshot |
