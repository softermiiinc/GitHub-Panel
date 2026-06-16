#!/bin/sh
set -e

echo "Starting GitHub Org Panel..."

# Validate required secrets are present
for var in GITHUB_PAT GITHUB_ORG AUTH_SECRET AUTH_GITHUB_ID AUTH_GITHUB_SECRET ALLOWED_GITHUB_USERS DATABASE_URL; do
  eval "value=\${$var:-}"
  if [ -z "$value" ]; then
    echo "ERROR: Required env var $var is not set. Did the deploy pipeline run?"
    exit 1
  fi
done

# Run Prisma migrations
node ./node_modules/prisma/build/index.js migrate deploy

echo "Secrets validated. Starting Next.js..."
exec node server.js
