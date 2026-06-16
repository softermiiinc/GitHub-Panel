# Deployment

## Docker Setup

### Dockerfile (Multi-Stage Build)

The `Dockerfile` uses a three-stage build:

**Stage 1: Deps** (`node:24-alpine`)
1. Copies `package*.json`
2. Runs `npm ci --ignore-scripts` to install dependencies

**Stage 2: Builder** (`node:24-alpine`)
1. Installs `openssl` (required by Prisma)
2. Copies `node_modules` from the deps stage
3. Copies the `prisma/` directory and generates the Prisma client (`npx prisma generate`)
4. Copies all source files
5. Runs `npm run build` (Next.js production build)

**Stage 3: Runner** (`node:24-alpine`)
1. Sets `NODE_ENV=production`
2. Creates a non-root user (`nextjs:nodejs`, UID/GID 1001)
3. Copies the standalone build output, static files, Prisma schema, and Prisma client
4. Copies `entrypoint.sh` and makes it executable
5. Switches to the `nextjs` user
6. Exposes port 3000
7. Includes a healthcheck: `wget --spider http://localhost:3000/` every 30s
8. Runs `entrypoint.sh` as the CMD

The standalone output (`output: "standalone"` in `next.config.ts`) produces a self-contained `server.js` that does not require `node_modules` at runtime (except for Prisma).

### Non-Root User

The container runs as user `nextjs` (UID 1001), not root. This limits the blast radius of any container escape.

## Entrypoint Script

`entrypoint.sh` runs on container start:

1. **Validates required environment variables**: Checks that all of the following are set:
   - `GITHUB_PAT`
   - `GITHUB_ORG`
   - `AUTH_SECRET`
   - `AUTH_GITHUB_ID`
   - `AUTH_GITHUB_SECRET`
   - `ALLOWED_GITHUB_USERS`
   - `DATABASE_URL`

   If any are missing, the container exits with an error message.

   > **Note:** There is no `GITHUB_OWNER_USERNAME` variable. Organization owners are automatically detected via the GitHub API based on their org admin role.

2. **Runs Prisma migrations**: `npx prisma migrate deploy` applies any pending migrations to the SQLite database.

3. **Starts Next.js**: `exec node server.js` replaces the shell process with the Node.js server.

## Local Docker Compose

`docker-compose.yml` runs the app locally:

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    env_file:
      - .env.local
    volumes:
      - panel-data:/data
    restart: unless-stopped
```

Usage:

```bash
docker compose up --build
```

The `panel-data` volume persists the SQLite database across container restarts.

## Production Docker Compose

`docker-compose.prod.yml` runs the app in production with a single `app` service:

```yaml
app:
  image: ghcr.io/<your-org>/gitpanel:<sha>
  ports:
    - "80:3000"
  env_file:
    - /dev/shm/panel.env
  volumes:
    - /opt/panel-data:/data
  restart: unless-stopped
```

- Build and push your own image (see the `Dockerfile`) to a registry your host can pull from.
- Binds host port 80 to container port 3000. Terminate TLS in front of the container — a reverse proxy, load balancer, or an edge service.
- Reads environment from an env file. Mount it from a RAM-backed path (e.g. `/dev/shm/panel.env`) so secrets are not written to disk.
- Data is persisted on a host-bind mount at `/opt/panel-data` (the SQLite database lives at `/data/panel.db`).

## CI/CD

### ci.yml -- PR Checks

Runs on every pull request targeting `main`:

1. Checkout code
2. Setup Node.js 24 with npm cache
3. Install dependencies (`npm ci`)
4. Generate Prisma client
5. Run ESLint (`npm run lint`)
6. Run TypeScript type check (`npx tsc --noEmit`)
7. Run the test suite (`npm test`) and production build (`npm run build`)

### Deploying

This repo does **not** bundle a deploy workflow — bring your own. A typical pipeline:

1. Build the Docker image and push it to a registry (e.g. GHCR).
2. On your host, pull the image and run it via `docker-compose.prod.yml`.
3. Deliver secrets to the container as environment variables (see below).
4. Migrations run automatically — the entrypoint runs `prisma migrate deploy` on start.

Wire this into GitHub Actions, any CI system, or run it by hand. Keep deploy credentials in your CI provider's secret store and prefer short-lived / OIDC credentials over long-lived keys.

## Secrets Management

The app reads all configuration from environment variables (see the [How-To Guide](how-to.md#environment-variables) for the full list). The required ones:

| Variable | Description |
|----------|-------------|
| `GITHUB_PAT` | GitHub PAT with admin:org + repo + read:org scopes |
| `GITHUB_ORG` | GitHub organization name |
| `AUTH_SECRET` | NextAuth JWT signing secret |
| `AUTH_GITHUB_ID` | GitHub OAuth App client ID |
| `AUTH_GITHUB_SECRET` | GitHub OAuth App client secret |
| `ALLOWED_GITHUB_USERS` | Comma-separated allowed usernames |
| `NOTIFY_WEBHOOK_URL` | (optional) Discord webhook URL |

> **Note:** there is no `GITHUB_OWNER_USERNAME` variable. Organization owners are detected automatically via the GitHub API.

**Deliver secrets securely.** Don't bake secrets into the image or commit them — inject them at runtime. Good options: your orchestrator's secret store, a managed parameter store (AWS SSM, GCP Secret Manager, HashiCorp Vault, …), or writing them to a RAM-backed file such as `/dev/shm/panel.env` that the container reads via `env_file`. Avoid persisting secrets to disk.

## Optional: edge auth gate

For defense in depth, put an identity-aware proxy in front of the app — Cloudflare Zero Trust Access, an OAuth2 proxy, or your load balancer's built-in auth — so requests are authenticated at the edge before reaching the panel. This yields a double gate: edge auth → NextAuth (app level). It is optional: the app always enforces its own GitHub OAuth plus the `ALLOWED_GITHUB_USERS` allowlist.
