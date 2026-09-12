#!/bin/sh
set -eu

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
