# Getting Started

## Prerequisites

- **Node.js 24** or later
- **npm** (comes with Node.js)
- A **GitHub Organization** you own or admin
- A **GitHub Personal Access Token (PAT)** with scopes: `admin:org`, `repo`, `read:org`
- A **GitHub OAuth App** for login authentication

## Local Setup

### 1. Clone the repository

```bash
git clone <repo-url>
cd GitHub-Panel
```

### 2. Install dependencies

```bash
npm ci
```

### 3. Configure environment variables

```bash
cp .env.local.example .env.local
```

Edit `.env.local` and fill in all required values:

| Variable | Description |
|----------|-------------|
| `GITHUB_PAT` | GitHub PAT with `admin:org` + `repo` + `read:org` scopes |
| `GITHUB_ORG` | Your GitHub organization name |
| `AUTH_GITHUB_ID` | GitHub OAuth App client ID |
| `AUTH_GITHUB_SECRET` | GitHub OAuth App client secret |
| `AUTH_SECRET` | Random string for signing NextAuth session JWTs |
| `ALLOWED_GITHUB_USERS` | Comma-separated GitHub usernames allowed to log in |
| `DATABASE_URL` | SQLite path, e.g. `file:./prisma/dev.db` |
| `NOTIFY_WEBHOOK_URL` | _(optional)_ Discord webhook URL for notifications |

> **Note:** There is no `GITHUB_OWNER_USERNAME` variable. The panel automatically detects organization owners by querying the GitHub API for each user's org membership role. Users who are GitHub org admins are assigned the `owner` panel role automatically.

### 4. Generate Prisma client and run migrations

```bash
npx prisma generate
npx prisma migrate dev
```

### 5. Start the dev server

```bash
npm run dev
```

The app runs at `http://localhost:3000`.

## GitHub OAuth App Setup

1. Go to **GitHub > Settings > Developer settings > OAuth Apps > New OAuth App**.
2. Set the fields:
   - **Application name**: `GitHub Panel` (or any name)
   - **Homepage URL**: `http://localhost:3000`
   - **Authorization callback URL**: `http://localhost:3000/api/auth/callback/github`
3. After creating, copy the **Client ID** into `AUTH_GITHUB_ID`.
4. Generate a **Client Secret** and copy it into `AUTH_GITHUB_SECRET`.

For production, update the Homepage URL and callback URL to your production domain.

## GitHub PAT Setup

1. Go to **GitHub > Settings > Developer settings > Personal access tokens > Tokens (classic)**.
2. Click **Generate new token (classic)**.
3. Select the following scopes:
   - `admin:org` -- manage organization membership, teams
   - `repo` -- manage repository access and settings
   - `read:org` -- read organization data
4. Copy the token into `GITHUB_PAT` in your `.env.local`.

The PAT should belong to the organization owner. All GitHub API calls the panel makes use this single PAT.

## First Login Walkthrough

1. Open `http://localhost:3000` in your browser.
2. You will be redirected to the `/login` page.
3. Click **Sign in with GitHub**. This initiates GitHub OAuth.
4. After authorizing, GitHub redirects back to the app.
5. The app checks if your GitHub username is in the `ALLOWED_GITHUB_USERS` list. If not, login is denied.
6. On successful login, a `PanelUser` record is created (or updated) in the SQLite database.
7. The app queries the GitHub API to determine your org role. If you are a GitHub org admin, you receive the `owner` panel role automatically. Otherwise you are assigned `admin` by default (can be changed to `viewer` by an owner).
8. You land on the **Dashboard** showing GitHub API rate limit, org info, recent logins, action counts, and top active users.

## RBAC Role Summary

| Panel Role | How Assigned | Capabilities |
|------------|--------------|--------------|
| **owner** | Auto-detected from GitHub org admin role | Full access: manage settings, panel users, all write operations |
| **admin** | Default for non-owner org members | All write operations (invite, remove, create teams, etc.) |
| **viewer** | Manually assigned by an owner via Panel Users page | Read-only access to all pages; cannot perform write operations |

## Available Scripts

```bash
npm run dev       # Start dev server with hot reload
npm run build     # Production build
npm run start     # Start production server
npm run lint      # ESLint
npx tsc --noEmit  # TypeScript type check
```
