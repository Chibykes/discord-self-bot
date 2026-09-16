#!/bin/sh
set -eu

# Local .env uses 127.0.0.1. Compose sets DATABASE_HOST=postgres.
if [ -n "${DATABASE_HOST:-}" ]; then
  user="${POSTGRES_USER:-postgres}"
  pass="${POSTGRES_PASSWORD:-postgres}"
  db="${POSTGRES_DB:-discord_self_bot}"
  port="${POSTGRES_PORT:-5432}"
  url="postgresql://${user}:${pass}@${DATABASE_HOST}:${port}/${db}?schema=public"
  export DATABASE_URL="$url"
  # prisma.config.ts reads DIRECT_DATABASE_URL (same host in single-node compose).
  export DIRECT_DATABASE_URL="$url"
fi

if [ -z "${DIRECT_DATABASE_URL:-}" ] && [ -n "${DATABASE_URL:-}" ]; then
  export DIRECT_DATABASE_URL="$DATABASE_URL"
fi

PRISMA_BIN="/prisma-cli/node_modules/.bin/prisma"
if [ ! -x "$PRISMA_BIN" ]; then
  echo "prisma CLI missing at ${PRISMA_BIN}" >&2
  exit 1
fi

# prisma.config.ts lives in /app and imports dotenv/prisma — resolve from prisma-cli install.
export NODE_PATH="/prisma-cli/node_modules${NODE_PATH:+:$NODE_PATH}"

attempts=0
until "$PRISMA_BIN" db push; do
  attempts=$((attempts + 1))
  if [ "$attempts" -ge 30 ]; then
    echo "prisma db push failed after ${attempts} attempts" >&2
    exit 1
  fi
  echo "waiting for postgres..."
  sleep 2
done

# Next.js standalone server (PORT / HOSTNAME from env).
exec node server.js
