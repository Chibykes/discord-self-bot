#!/bin/sh
set -eu

# Local .env uses 127.0.0.1. Compose sets DATABASE_HOST=postgres.
if [ -n "${DATABASE_HOST:-}" ]; then
  user="${POSTGRES_USER:-postgres}"
  pass="${POSTGRES_PASSWORD:-postgres}"
  db="${POSTGRES_DB:-discord_self_bot}"
  port="${POSTGRES_PORT:-5432}"
  export DATABASE_URL="postgresql://${user}:${pass}@${DATABASE_HOST}:${port}/${db}?schema=public"
fi

attempts=0
until pnpm exec prisma db push; do
  attempts=$((attempts + 1))
  if [ "$attempts" -ge 30 ]; then
    echo "prisma db push failed after ${attempts} attempts" >&2
    exit 1
  fi
  echo "waiting for postgres..."
  sleep 2
done

exec pnpm start
