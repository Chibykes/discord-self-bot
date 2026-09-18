# Database seed (first deploy)

The `migrate` service runs **`prisma migrate deploy` only**. It does **not** seed on every `docker compose up`. That avoids resetting bot price, currency rate, and deposit method rows on each deploy.

Seed once after the first successful stack start (empty or freshly migrated DB).

## Prerequisites

- Postgres healthy (`docker compose ps`)
- `.env` present with DB credentials matching compose
- App/migrate images available (`docker compose pull`)

```bash
docker compose pull
docker compose up -d
docker compose ps
```

`app` depends on `migrate` completing migrations first. Wait until postgres is healthy and migrate has exited successfully before seeding. Images come from GHCR (see [vps-setup.md](./vps-setup.md)); no `--build` on the VPS.

## First-deploy seed

```bash
docker compose run --rm migrate prisma db seed
```

What this does:

| Flag / part | Meaning |
|---|---|
| `run` | One-off container for the `migrate` service (not the long-running `app`) |
| `--rm` | Delete that container when the command exits |
| `migrate` | Service from `docker-compose.yml` (migrator image + DB env) |
| `prisma db seed` | Runs `prisma/seed.ts` via `prisma.config.ts` |

Expected: system user, NGN currency rate, Paystack deposit method, and default bot price (`spinup`) are created or updated.

## When to run again

- **First deploy / empty DB** — yes.
- **Routine deploys** — no. Migrations alone are enough.
- **New environment** (new VPS, wiped volume) — yes, after migrate.

## Warning: current seed overwrites

`prisma/seed.ts` uses `upsert` / `update` for those defaults. Running seed again **resets** seeded fields (for example bot price back to 10,000 credits / 30 days) even if you changed them in admin.

Until the seed script is changed to create-only (`update: {}` / skip when found), treat:

```bash
docker compose run --rm migrate prisma db seed
```

as a **first boot** (or intentional reset) command, not a deploy habit.

## Local (non-Docker) equivalent

With Postgres reachable and `DATABASE_URL` / `DIRECT_DATABASE_URL` set:

```bash
pnpm db:seed
```

## Verify

```bash
docker compose logs migrate --tail 50
# after seed, spot-check via app admin (bot price, deposit methods)
# or:
docker compose exec postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c \
  'select id, "creditsPerPeriod", "periodDays" from bot_prices;'
```

(Adjust user/db names to match your `.env`.)
