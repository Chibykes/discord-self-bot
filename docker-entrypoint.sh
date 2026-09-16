#!/bin/sh
set -eu

# Local .env.local points at 127.0.0.1. Compose sets DATABASE_HOST=postgres.
if [ -n "${DATABASE_HOST:-}" ]; then
  user="${POSTGRES_USER:-postgres}"
  pass="${POSTGRES_PASSWORD:-postgres}"
  db="${POSTGRES_DB:-discord_self_bot}"
  port="${POSTGRES_PORT:-5432}"
  url="postgresql://${user}:${pass}@${DATABASE_HOST}:${port}/${db}?schema=public"
  export DATABASE_URL="$url"
  export DIRECT_DATABASE_URL="$url"
fi

: "${DATABASE_URL:?DATABASE_URL is not set}"
export DIRECT_DATABASE_URL="${DIRECT_DATABASE_URL:-$DATABASE_URL}"

# Postgres can report healthy a moment before it accepts connections.
node -e '
const net = require("node:net");
const { hostname, port } = new URL(process.env.DIRECT_DATABASE_URL);
const target = { host: hostname, port: Number(port) || 5432 };
const deadline = Date.now() + 90_000;
let announced = false;
const attempt = () => {
  const socket = net.connect(target);
  socket.setTimeout(3000);
  socket.once("connect", () => { socket.end(); process.exit(0); });
  const retry = () => {
    socket.destroy();
    if (Date.now() > deadline) {
      console.error(`postgres unreachable at ${target.host}:${target.port}`);
      process.exit(1);
    }
    if (!announced) { console.log("waiting for postgres..."); announced = true; }
    setTimeout(attempt, 1000);
  };
  socket.once("error", retry);
  socket.once("timeout", retry);
};
attempt();
'

# deploy = apply prisma/migrations (default). push = sync schema without migrations
# (use for a DB that was originally created with `db push`). none = skip.
case "${PRISMA_MIGRATE:-deploy}" in
  deploy) (cd /opt/prisma && ./node_modules/.bin/prisma migrate deploy) ;;
  push) (cd /opt/prisma && ./node_modules/.bin/prisma db push --skip-generate) ;;
  none) echo "PRISMA_MIGRATE=none — skipping schema sync" ;;
  *) echo "invalid PRISMA_MIGRATE: ${PRISMA_MIGRATE}" >&2 && exit 1 ;;
esac

# Next.js standalone server (PORT / HOSTNAME from env).
exec node server.js
